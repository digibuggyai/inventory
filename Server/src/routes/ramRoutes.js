const express = require("express");
const ramController = require("../controller/ramController");
const formValidatorMiddleware = require("../middleware/formValidatorMiddleware");
const linkAcceptorMiddleware = require("../middleware/linkAcceptorMiddleware");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");

//Routers
const router = express.Router();

router
  .route("/")
  .get(ramController.getAllRam)
  .post(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    ramController.addRam,
  );

// router.patch("/:id/stock", compController.updateStock);

router
  .route("/:id")
  .get(ramController.getRam)
  .patch(
    adminOnlyMiddleware.adminOnly,
    formValidatorMiddleware.compValidate,
    linkAcceptorMiddleware.linkAcceptor,
    ramController.updateRam,
  );

module.exports = router;
