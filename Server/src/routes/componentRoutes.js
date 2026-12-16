const express = require("express");
const componentActionRoutes = require("../routes/componentActionRoutes");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router.use("/:id", adminOnlyMiddleware.adminOnly, componentActionRoutes);

module.exports = router;
