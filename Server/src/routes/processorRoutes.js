const express = require("express");
const processorController = require("../controller/processorController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router
  .route("/")
  .get(processorController.getAllProcessor)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    processorController.addProcessor,
  );

// router.patch("/:id/stock", compController.updateStock);

router
  .route("/:id")
  .get(processorController.getProcessor)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    processorController.updateProcessor,
  );

module.exports = router;
