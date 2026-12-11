const authController = require("../controller/authController");

// Anyone can read (GET). Every other request (POST, PATCH, DELETE...)
// needs a logged-in user with the "admin" role.
exports.isLogin = (req, res, next) => {
  // 1) Must be logged in
  authController.protect(req, res, (err) => {
    if (err) return next(err);
    next();
  });
};
