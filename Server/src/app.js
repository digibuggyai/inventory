const path = require("path");
const express = require("express");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const hpp = require("hpp");
const compression = require("compression");
const cors = require("cors");
const monitorRouter = require("../src/routes/monitorRoutes");
const marginRoute = require("./routes/marginRoutes");
const userRouter = require("./routes/userRoutes");
const isLoginMiddleware = require("./middleware/isLoginMiddleware");
const disrepencyRouter = require("../src/routes/disrepencyRoutes");
const cabinetRouter = require("../src/routes/cabinetRoutes");
const cpuCoolerRouter = require("../src/routes/cpuCoolerRoutes");
const motherboardRouter = require("../src/routes/motherboardRoutes");
const processorRouter = require("../src/routes/processorRoutes");
const psuRouter = require("../src/routes/psuRoutes");
const storageRouter = require("../src/routes/storageRoutes");
const ramRouter = require("./routes/ramRoutes");
const gpuRouter = require("../src/routes/gpuRoutes");
const formDataRouter = require("../src/routes/formDataRoutes");
const componentRouter = require("../src/routes/componentRoutes");
const AppError = require("../utils/AppError");
const verifyApiKeyMiddleware = require("../src/middleware/verifyApiKeyMiddleware");
const compController = require("../src/controller/compContoller");
const errorHandlerMiddleware = require("./middleware/errorHandlerMiddleware");
const app = express();
//Railway sits behind a proxy, so trust it to get the real client IP (needed for rate limiting)
app.set("trust proxy", 1);
//Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        connectSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", "data:"],
      },
    },
  }),
);
//Rate Limiting
const limiter = rateLimit({
  max: 1000,
  windowMs: 60 * 60 * 1000,
  message: "Too many Request From this Ip please try again after an hour",
});
app.use("/api", limiter);
//CORS (only matters if the client is served from a different domain)
const corsOptions = {
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
};
app.use(cors(corsOptions));
//To convert to json object
app.use(express.json({ limit: "10kb" }));
//parse cookie from req object
app.use(cookieParser());
//Express 5 makes req.query read-only, so make it a normal object again for the sanitizers below
app.use((req, res, next) => {
  Object.defineProperty(req, "query", {
    value: { ...req.query },
    writable: true,
    configurable: true,
    enumerable: true,
  });
  next();
});
//Data Sanitization against NoSQL query injection
//allowDots keeps filters like brand.name and urls.siteName ($ operators are still removed)
app.use(mongoSanitize({ allowDots: true }));
//Prevent Parameter pollution
app.use(
  hpp({
    whitelist: ["price"],
  }),
);
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}
app.use(compression());
//Serving the built React app (Client/dist) so client and API run on one domain
const clientDist = path.join(__dirname, "../../Client/dist");
app.use(express.static(clientDist));
//Any non-API page (e.g. a refresh on /gpu) gets index.html so React can handle the route
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});
app.get("/api/v1/health", (req, res) => {
  res.json({
    success: true,
    message: "POM API is running",
  });
});

app.use("/api/v1/users", userRouter);
app.get(
  "/api/v1/comp",
  verifyApiKeyMiddleware.verifyApiKey,
  compController.getAllComponents,
);
//only login user can use this application
app.use(isLoginMiddleware.isLogin);

app.use("/api/v1/margin", marginRoute);
app.use("/api/v1/formdata", formDataRouter);
app.use("/api/v1/discrepancy", disrepencyRouter);
app.use("/api/v1/comp", componentRouter);
//components
app.use("/api/v1/gpu", gpuRouter);
app.use("/api/v1/ram", ramRouter);
app.use("/api/v1/storage", storageRouter);
app.use("/api/v1/psu", psuRouter);
app.use("/api/v1/processor", processorRouter);
app.use("/api/v1/motherboard", motherboardRouter);
app.use("/api/v1/cooler", cpuCoolerRouter);
app.use("/api/v1/cabinet", cabinetRouter);
app.use("/api/v1/monitor", monitorRouter);

//if no route is found then only this will gonna run
app.all("/{*splat}", (req, res, next) => {
  // next(err); //-----> in any middleware if you pass args to next() it gonna go staright to err middlware
  next(new AppError(`can't find ${req.originalUrl} on the server`, 404));
});
app.use(errorHandlerMiddleware);
module.exports = app;
