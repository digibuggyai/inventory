const express = require("express");
const monitorController = require("../controller/monitorController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
//Routers
const router = express.Router();

router
  .route("/")
  .get(monitorController.getAllMonitor)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    monitorController.addMonitor,
  );

router
  .route("/:id")
  .get(monitorController.getMonitor)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    monitorController.updateMonitor,
  );

module.exports = router;
