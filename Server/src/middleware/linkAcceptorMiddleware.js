const Component = require("../models/componentModel");
const AppError = require("../../utils/AppError");
const catchAsync = require("../../utils/catchAsync");

// Stores we can scrape. `siteName` must match the scraper registry.
const STORES = [
  {
    siteName: "mdcomputers",
    pattern: /^https?:\/\/(www\.)?mdcomputers\.in(\/|$)/i,
    toStoredLink: (link) => link,
  },
  {
    siteName: "vishalperipherals",
    pattern: /^https?:\/\/(www\.)?vishalperipherals\.com(\/|$)/i,
    // Shopify product JSON lives at "<product url>.js"
    toStoredLink: (link) => {
      const cleanLink = link.split("?")[0];
      return cleanLink.endsWith(".js") ? cleanLink : `${cleanLink}.js`;
    },
  },
  {
    siteName: "amazon",
    pattern:
      /^https?:\/\/(www\.)?amazon\.in\/(.*\/)?(dp|gp\/product)\/[A-Z0-9]{10}/i,
    toStoredLink: (link) =>
      link.match(/^.*?\/(dp|gp\/product)\/[A-Z0-9]{10}/i)[0],
  },
  {
    siteName: "computech",
    // only product pages, not category pages
    pattern: /^https?:\/\/(www\.)?computechstore\.in\/product\/[^/?#]+/i,
    toStoredLink: (link) => link.split(/[?#]/)[0],
  },
];

// Turns `req.body.urls` (a list of product links) into
// [{ siteName, link }] for the model.
// On PATCH the submitted list replaces the old one, but links that are kept
// keep their existing scraped data.
exports.linkAcceptor = catchAsync(async (req, res, next) => {
  if (req.body.urls === undefined) {
    return next();
  }
  if (!Array.isArray(req.body.urls)) {
    return next(new AppError("urls must be a list of product links", 400));
  }

  const existing = new Map();
  if (req.method === "PATCH") {
    const comp = await Component.findById(req.params.id);
    if (!comp) {
      return next(new AppError("No Product Found", 404));
    }
    comp.urls.forEach((url) => existing.set(url.link, url.toObject()));
    //url.toObject() this converts json to js object
  }

  const urls = new Map();
  for (const raw of req.body.urls) {
    const link = String(raw ?? "").trim();
    const store = STORES.find((s) => s.pattern.test(link));
    // .test() is a JavaScript RegEx method.
    // It checks whether the supplied URL matches the regex pattern.
    if (!store) {
      return next(
        new AppError(
          "Please Provide Either Mdcomputer , Vishalperipherals , Amazon or Computechstore link",
          400,
        ),
      );
    }
    const storedLink = store.toStoredLink(link);
    urls.set(
      storedLink,
      existing.get(storedLink) ?? {
        siteName: store.siteName,
        link: storedLink,
      },
    );
  }

  req.body.urls = [...urls.values()];
  next();
});
