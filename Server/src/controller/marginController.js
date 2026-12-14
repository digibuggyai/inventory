const Margin = require("../models/marginModel");
const handleFactory = require("../controller/handleFactory");

// GET /v1/margin?sort=category
exports.getMargins = handleFactory.getAll(Margin);

// PATCH /v1/margin/:id   body: { margin: 5 }
exports.updateMargin = handleFactory.updateWhere(Margin, {
  allowedFields: ["margin"],
  notFoundMessage: "No margin found for this category",
});
