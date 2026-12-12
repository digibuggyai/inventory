const express = require("express");
const gpuController = require("../controller/gpuController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const compController = require("../controller/compContoller");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
//Routers
const router = express.Router();

router
  .route("/")
  .get(gpuController.getAllGpu)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    gpuController.addGpu,
  );

// router.patch("/:id/stock", compController.updateStock);

router
  .route("/:id")
  .get(gpuController.getGpu)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    gpuController.updateGpu,
  );
// .delete(gpuController.deleteGpu);

module.exports = router;
