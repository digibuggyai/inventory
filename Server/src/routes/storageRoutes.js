const express = require("express");
const storageController = require("../controller/storageController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router
  .route("/")
  .get(storageController.getAllStorage)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    storageController.addStorage,
  );

// router.patch("/:id/stock", compController.updateStock);

router
  .route("/:id")
  .get(storageController.getStorage)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    storageController.updateStorage,
  );

module.exports = router;
