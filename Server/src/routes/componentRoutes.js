const express = require("express");
const compController = require("../controller/compContoller");
const priceUpdateCooldownMiddleware = require("../middleware/priceUpdateCooldownMiddleware");
const componentActionRoutes = require("../routes/componentActionRoutes");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
//Routers
const router = express.Router();

router.use("/:id", adminOnlyMiddleware.adminOnly, componentActionRoutes);

module.exports = router;
