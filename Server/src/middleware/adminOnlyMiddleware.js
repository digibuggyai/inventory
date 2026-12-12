const authController = require("../controller/authController");

// needs a logged-in user with the "admin" role.
exports.adminOnly = (req, res, next) => {
  authController.protect(req, res, (err) => {
    if (err) return next(err);
    // 2) Must be an admin
    authController.restrictTo("admin")(req, res, next);
  });
};
