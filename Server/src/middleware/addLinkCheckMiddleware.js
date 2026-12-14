const Component = require("../models/componentModel");
const Discrepancy = require("../models/discrepancyModel");
const AppError = require("../../utils/AppError");
const catchAsync = require("../../utils/catchAsync");

const STORES = [
  {
    siteName: "mdcomputers",
    pattern: /^https?:\/\/(www\.)?mdcomputers\.in(\/|$)/i,
    toStoredLink: (link) => link,
  },
  {
    siteName: "vishalperipherals",
    pattern: /^https?:\/\/(www\.)?vishalperipherals\.com(\/|$)/i,
    // Shopify product JSON lives at "<product url>.js"
    toStoredLink: (link) => {
      const cleanLink = link.split("?")[0];
      return cleanLink.endsWith(".js") ? cleanLink : `${cleanLink}.js`;
    },
  },
];
// "Add price link" items: must be an MD or Vishal link for a store the product doesn't have yet
exports.addLinkCheck = catchAsync(async (req, res, next) => {
  const addItems = (req.body.discrepancies ?? []).filter(
    (item) => item.field === "add_url",
  );
  if (addItems.length === 0) return next();

  // POST sends componentId; PATCH /mydiscrepancy/:id only sends discrepancies
  let componentId = req.body.componentId;
  if (!componentId) {
    const report = await Discrepancy.findById(req.params.id).select(
      "componentId",
    );
    if (!report) {
      return next(
        new AppError(
          "This report has already been reviewed or no longer exists.",
          404,
        ),
      );
    }
    componentId = report.componentId;
  }

  const comp = await Component.findById(componentId).select("urls");
  if (!comp) {
    return next(new AppError("Invalid component Id", 404));
  }
  const seen = new Set(); // stores already used in this report

  for (const item of addItems) {
    const store = STORES.find((s) =>
      s.pattern.test(String(item.correct ?? "").trim()),
    );
    if (!store) {
      return next(
        new AppError(
          "Please Provide Either Mdcomputer or Vishalperipherals link",
          400,
        ),
      );
    }
    // already saved on the product, or already asked for earlier in this report
    if (
      comp.urls.some((u) => u.siteName === store.siteName) ||
      seen.has(store.siteName)
    ) {
      return next(
        new AppError("This product already has a link for that store", 400),
      );
    }
    seen.add(store.siteName);
  }
  next();
});
