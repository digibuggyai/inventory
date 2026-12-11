const authController = require("../controller/authController");

// Anyone can read (GET). Every other request (POST, PATCH, DELETE...)
// needs a logged-in user with the "admin" role.
exports.adminOnlyWrites = (req, res, next) => {
  if (req.method === "GET") {
    return next();
  }
  // 1) Must be logged in
  authController.protect(req, res, (err) => {
    if (err) return next(err);
    // 2) Must be an admin
    authController.restrictTo("admin")(req, res, next);
  });
};
