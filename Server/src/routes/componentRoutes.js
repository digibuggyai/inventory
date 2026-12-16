const express = require("express");
const componentActionRoutes = require("../routes/componentActionRoutes");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
const verifyApiKeyMiddleware = require("../middleware/verifyApiKeyMiddleware");
const compController = require("../controller/compContoller");
//Routers
const router = express.Router();

router.get(
  "/",
  verifyApiKeyMiddleware.verifyApiKey,
  compController.getAllComponents,
);

router.use("/:id", adminOnlyMiddleware.adminOnly, componentActionRoutes);

module.exports = router;
