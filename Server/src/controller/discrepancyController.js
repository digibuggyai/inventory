const Discrepancy = require("../models/discrepancyModel");
const catchAsync = require("../../utils/catchAsync");
const Component = require("../models/componentModel");
const User = require("../models/userModel");
const AppError = require("../../utils/AppError");
const ApiFeatures = require("../../utils/ApiFeatures");
const handleFactory = require("../controller/handleFactory");

exports.rasieDiscrepancy = catchAsync(async (req, res, next) => {
  const { componentId, discrepancies } = req.body;
  const component = await Component.findById(componentId);
  if (!component) {
    return next(new AppError("Invalid component Id", 404));
  }
  const newDiscrepancy = await Discrepancy.create({
    userId: req.user._id,
    componentId: componentId,
    discrepancies,
  });

  res.status(201).json({
    status: "success",
    message: "Discrepancy submitted successfully",
    data: {
      data: newDiscrepancy,
    },
  });
});

// user: only their own
exports.getMyDiscrepancies = handleFactory.getAll(Discrepancy, {
  buildFilter: (req) => ({ userId: req.user._id }),
  popOptions: { path: "componentId", select: "name category" },
});

// admin: everything, no filter, no null
exports.getAllDiscrepancies = handleFactory.getAll(Discrepancy, {
  popOptions: [
    { path: "userId", select: "name email" },
    { path: "componentId", select: "name category" },
  ],
});
exports.getDiscrepancyById = handleFactory.getOne(Discrepancy, {
  popOptions: [
    { path: "userId", select: "name email" },
    { path: "componentId", select: "name category" },
  ],
});

exports.deleteDiscrepancy = handleFactory.deleteOne(Discrepancy, {
  buildFilter: (req) => ({ userId: req.user._id, status: "pending" }),
  notFoundMessage: "This report has already been reviewed or no longer exists.",
});

exports.updateMyDiscrepancy = handleFactory.updateWhere(Discrepancy, {
  buildFilter: (req) => ({ userId: req.user._id, status: "pending" }),
  allowedFields: ["discrepancies"],
  notFoundMessage: "This report has already been reviewed or no longer exists.",
});

exports.updateDiscrepancy = handleFactory.updateWhere(Discrepancy, {
  buildFilter: () => ({ status: "pending" }),
  allowedFields: ["status", "reviewNote"],
  extra: (req) => ({ reviewedBy: req.user._id }),
  notFoundMessage: "No pending discrepancy found",
});
