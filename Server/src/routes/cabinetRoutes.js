const express = require("express");
const cabinetController = require("../controller/cabinetController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
//Routers
const router = express.Router();

router
  .route("/")
  .get(cabinetController.getAllCabinet)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    cabinetController.addCabinet,
  );

router
  .route("/:id")
  .get(cabinetController.getCabinet)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    cabinetController.updateCabinet,
  );

module.exports = router;
