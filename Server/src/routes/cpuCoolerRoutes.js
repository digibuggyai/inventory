const express = require("express");
const cpuCoolerController = require("../controller/cpuCoolerController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router
  .route("/")
  .get(cpuCoolerController.getAllCpuCooler)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    cpuCoolerController.addCpuCooler,
  );

router
  .route("/:id")
  .get(cpuCoolerController.getCpuCooler)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    cpuCoolerController.updateCpuCooler,
  );

module.exports = router;
