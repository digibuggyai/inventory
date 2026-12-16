const catchAsync = require("../../utils/catchAsync");

exports.verifyApiKey = catchAsync(async (req, res, next) => {
  const apiKey = req.headers["x-api-key"]; // header is an array
  console.log(req.headers["x-api-key"]);
  if (!apiKey || apiKey !== process.env.GOOGLE_API_KEY) {
    console.log(`this is the ${process.env.GOOGLE_API_KEY}`);
    return res.status(401).json({
      status: "fail",
      message: "Invalid API Key",
    });
  }
  next();
});
