const express = require("express");
const marginController = require("../controller/marginController");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
const router = express.Router();

router.get("/", adminOnlyMiddleware.adminOnly, marginController.getMargins);
router.patch(
  "/:id",
  adminOnlyMiddleware.adminOnly,
  marginController.updateMargin,
);

module.exports = router;
