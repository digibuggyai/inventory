# Product Operations Manager

An internal inventory tool for PC components. It keeps a catalogue of GPUs, RAM, storage, motherboards, processors, PSUs, CPU coolers and cabinets in MongoDB, and keeps each product in sync with the DigiBuggy store admin panel. It can also refresh prices by scraping competitor product pages (MD Computers and Vishal Peripherals).

The repo is an npm workspace with two packages:

| Folder    | What it is                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `Server/` | Express 5 + Mongoose REST API, DigiBuggy client, price scrapers               |
| `Client/` | React 19 + Vite single-page app (Tailwind CSS v4, shadcn/ui, TanStack Table)  |
| `postman/`| Postman collections for every API route                                       |

In production the server also serves the built client from `Client/dist`, so the UI and the API run on one domain.

## How it works

- **Reads are public, writes are admin only.** Any `GET` under `/api/v1` is open. Every other method needs a logged-in user whose `role` is `admin` (JWT in a `jwt` cookie or an `Authorization: Bearer` header).
- **Every write goes to two places.** Creating, editing, deleting or changing the stock of a product updates MongoDB and the DigiBuggy admin panel inside one MongoDB transaction. If DigiBuggy succeeds but the local commit fails, the server logs an `ORPHAN on DigiBuggy` line and returns a 500 that says a manual sync is needed.
- **The server logs in to DigiBuggy on startup.** It will not start listening until that login succeeds.
- **Price updates come from competitor links.** Each product can store product URLs from `mdcomputers.in` and `vishalperipherals.com`. A price update scrapes them, takes the first in-stock price (MD Computers first, then Vishal Peripherals), adds a 2% margin, saves it and pushes it to DigiBuggy.
  - A product is not re-scraped if it was updated by link within `COOLDOWN_MS`.
  - A sale price is added to `priceRecord` (last 90 entries) at most once every `COOLDOWN_MS × 12`.
  - Products with source `avs` or `digibuggy` are flagged `needReview` when no link is in stock, or when the new sale price drops below `cost_price`.
- **Form values are checked against fixed lists.** Brands, chipsets, memory types and sizes, editions, RAM types and sockets come from the JSON files in `Server/utils/`. The same lists are served to the client through `/api/v1/formdata/:info`.

## Requirements

- Node.js 22 or newer
- A MongoDB **replica set** (MongoDB Atlas works). The server uses transactions, which a standalone `mongod` does not support.
- Login details for the DigiBuggy admin panel
- SMTP details for the welcome and password-reset emails

## Setup

1. Install the dependencies for both packages from the repo root:

   ```bash
   npm install
   ```

2. Create `Server/config.env` (it is git-ignored):

   ```env
   NODE_ENV=development
   PORT=8089
   CLIENT_URL=http://localhost:5173

   # MongoDB. "<db_password>" in DATABASE is replaced with DATABASE_PASSWORD.
   DATABASE=mongodb+srv://<user>:<db_password>@<cluster>/<db>?retryWrites=true&w=majority
   DATABASE_PASSWORD=

   # Auth
   JWT_SECRET=
   JWT_EXPIRES_IN=90d
   JWT_COOKIE_EXPIRES_IN=90   # days

   # DigiBuggy admin panel login
   BASE_URL=
   EMAIL=
   PASSWORD=

   # Price update cooldown in milliseconds (6 hours = 21600000)
   COOLDOWN_MS=21600000

   # Email: development (any SMTP server, such as Mailtrap)
   EMAIL_FROM=
   EMAIL_HOST=
   EMAIL_PORT=
   EMAIL_USER_NAME=
   EMAIL_PASS_KEY=

   # Email: production (Gmail)
   EMAIL_USERNAME=
   EMAIL_PASSWORD=
   ```

   Keep `PORT=8089` for local development: the Vite dev server proxies `/api` to `http://127.0.0.1:8089`.

3. Create an admin. Sign up through `POST /api/v1/users/signup`, then set that user's `role` to `"admin"` in MongoDB. There is no API route for changing roles.

## Running

From the repo root:

| Command         | What it does                                                                  |
| --------------- | ----------------------------------------------------------------------------- |
| `npm run dev`   | Starts the API with nodemon and the Vite dev server together (`concurrently`) |
| `npm run build` | Builds the client into `Client/dist`                                          |
| `npm start`     | Starts the API with Node, serving the built client                            |

In development, open http://localhost:5173. In production, run `npm run build` and then `npm start`, and open the server's own address.

Each package can also be run on its own: `npm run dev -w Server`, `npm run dev -w Client`, and `npm run lint -w Client`.

There are no automated tests yet.

## API

Base path: `/api/v1`. `GET` requests are public. All other requests need an admin, except the `/users` routes.

### Users

| Method | Path                          | Notes                          |
| ------ | ----------------------------- | ------------------------------ |
| POST   | `/users/signup`               | Sends a welcome email          |
| POST   | `/users/login`                | Sets the `jwt` cookie          |
| GET    | `/users/logout`               |                                |
| POST   | `/users/forgotpassword`       | Emails a reset link (10 min)   |
| PATCH  | `/users/resetpassword/:token` |                                |
| GET    | `/users/me`                   | Logged-in users only           |
| PATCH  | `/users/updatepassword`       | Logged-in users only           |

### Components

The same routes exist for each category: `gpu`, `ram`, `storage`, `psu`, `processor`, `motherboard`, `cooler` and `cabinet`.

| Method | Path              | Notes                                              |
| ------ | ----------------- | -------------------------------------------------- |
| GET    | `/:category`      | List, with filtering, sorting and paging           |
| POST   | `/:category`      | Create in MongoDB and on DigiBuggy                 |
| GET    | `/:category/:id`  |                                                    |
| PATCH  | `/:category/:id`  | Update; DigiBuggy fields are pushed there as well  |

List queries support:

- field filters, with `gte`, `gt`, `lte` and `lt`, for example `?sale_price[lte]=20000`
- `sort=field1,-field2` (default `-createdAt`)
- `fields=name,sale_price`
- `page` and `limit` (default limit 100)

`POST` and `PATCH` accept `urls`: a list of `mdcomputers.in` or `vishalperipherals.com` product links. On `PATCH` the list replaces the old one, and links that are kept keep their last scraped data.

### Product actions

Under `/comp/:id`, for a product of any category:

| Method | Path           | What it does                                                                                                  |
| ------ | -------------- | ------------------------------------------------------------------------------------------------------------- |
| PATCH  | `/createpage`  | Creates the product page on DigiBuggy. Needs `cost_price` and `source` in the body.                           |
| PATCH  | `/priceupdate` | Scrapes the stored links and updates the price (see [How it works](#how-it-works))                            |
| PATCH  | `/stock`       | Changes the stock `source`. Needs a product page first. Some changes are saved locally only; the rest mark the product out of stock on DigiBuggy. |
| PATCH  | `/review`      | Sets `needReview` from the body                                                                                |
| DELETE | `/delete`      | Deletes from DigiBuggy and MongoDB                                                                             |

`source` is one of `avs`, `digibuggy`, `back2back` or `ondemand` (the default).

### Other

| Method | Path                | Notes                                                                                         |
| ------ | ------------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/health`           | Health check                                                                                  |
| GET    | `/formdata/:info`   | `info` is `brands`, `chipsets`, `memtypes`, `memsizes`, `editions`, `ramTypes` or `sockets`   |

The `postman/` folder has a request for each of these routes. Set `base_url` in the Development environment before using it.

## Project layout

```
Server/
  src/
    server.js            DB connection, DigiBuggy login, starts listening
    app.js               Security middleware, static client, routes
    routes/              One router per category, plus users, formdata and comp
    controller/          handleFactory.js holds the shared CRUD + DigiBuggy sync
    middleware/          Admin check, form validation, link checks, price cooldown, stock and page checks
    models/              componentModel.js is the base schema; each category is a discriminator
  utils/
    digibuggyHuman/      Logs in to DigiBuggy and calls its admin panel, one class per category
    scrapers/            One scraper per competitor site, registered in index.js
    *.json               Allowed values for the form fields
Client/
  src/
    App.jsx              Sidebar and category switching; checks admin status via /users/me
    feature/<category>-inventory/   Table, columns, filters, form config and validation per category
    components/ui/       shadcn/ui components
    services/api.js      Axios instance with baseURL /api
```

### Adding a competitor site

1. Write a `SiteScraper` subclass in `Server/utils/scrapers/`.
2. Register it in `Server/utils/scrapers/index.js` under a site name.
3. Add the site's URL pattern to `STORES` in `Server/src/middleware/linkAcceptorMiddleware.js`, using the same site name.
4. Add the site name to the priority list in `updatePrice` in `Server/src/controller/compContoller.js`.
