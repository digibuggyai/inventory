const express = require("express");
const discrepancyController = require("../controller/discrepancyController");
const adminOnlyMiddleware = require("../middleware/adminOnlyMiddleware");
const authController = require("../controller/authController");
const addLinkCheckMiddleware = require("../middleware/addLinkCheckMiddleware");
//Routers
const router = express.Router();

router.route("/mydiscrepancy").get(discrepancyController.getMyDiscrepancies);
// user: edit own report while it's still pending
router
  .route("/mydiscrepancy/:id")
  .patch(
    addLinkCheckMiddleware.addLinkCheck,
    discrepancyController.updateMyDiscrepancy,
  );
router
  .route("/")
  .get(adminOnlyMiddleware.adminOnly, discrepancyController.getAllDiscrepancies)
  .post(
    authController.restrictTo("user"),
    addLinkCheckMiddleware.addLinkCheck,
    discrepancyController.rasieDiscrepancy,
  );

router
  .route("/:id")
  .get(adminOnlyMiddleware.adminOnly, discrepancyController.getDiscrepancyById)
  // admin: set status and reviewNote
  .patch(adminOnlyMiddleware.adminOnly, discrepancyController.updateDiscrepancy)
  .delete(discrepancyController.deleteDiscrepancy);

module.exports = router;
