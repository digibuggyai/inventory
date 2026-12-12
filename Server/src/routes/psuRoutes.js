const express = require("express");
const psuController = require("../controller/psuController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router
  .route("/")
  .get(psuController.getAllPSU)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    psuController.addPSU,
  );

// router.patch("/:id/stock", compController.updateStock);

router
  .route("/:id")
  .get(psuController.getPSU)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    psuController.updatePSU,
  );

module.exports = router;
