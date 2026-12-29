const mongoose = require("mongoose");
const Component = require("../models/componentModel");
const AppError = require("../../utils/AppError");
const PriceScraper = require("../../utils/PriceScraper");
const catchAsync = require("../../utils/catchAsync");
const digibuggy = require("../../utils/digibuggyHuman/DigiBuggy");
const Margin = require("../models/marginModel");
const DEFAULT_MARGIN = 2;
const COOLDOWN_MS = process.env.COOLDOWN_MS;
const handleFactory = require("../controller/handleFactory");

function addMargin(price, margin) {
  const multiplyer = 1 + margin / 100;
  return Math.round(price * multiplyer);
}
async function getMargin(category) {
  const doc = await Margin.findOne({ category }).lean();
  return doc?.margin ?? DEFAULT_MARGIN;
}

function checkDay(dayName) {
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(new Date());

  if (day === dayName) {
    return true;
  }
  return false;
}

exports.updatePrice = catchAsync(async (req, res, next) => {
  let comp = req.component; // loaded (and 404-checked) by priceUpdateCooldown
  if (!comp.urls?.length && ["avs", "digibuggy"].includes(comp.source)) {
    if (checkDay("Monday")) {
      comp.needReview = true;
      await comp.save();
    }
    return next(
      new AppError(
        "No Url Present For this Product Add Url To update its Price",
        400,
      ),
    );
  }
  // we will use the for loop , and find every
  const sitePriceMap = new Map();
  for (const url of comp.urls || []) {
    const siteName = url.get("siteName");
    const link = url.get("link");
    const scraper = new PriceScraper(siteName, link);
    let scraped;
    try {
      scraped = await new PriceScraper(siteName, link).scrape();
    } catch (err) {
      //catch block ensure if one of the link fails it won't stop
      console.error(`${siteName} skipped for ${comp.name}:`, err.message);
      continue;
    }
    url.scraped = scraped; // this will add the scraped in the comp.urls
    sitePriceMap.set(siteName, scraped);
  }
  // Priority: MD Computers > modxcomputers > Vishal Peripherals > Amazon > Computech
  const selectedPrice = [
    "mdcomputers",
    "modxcomputers",
    "vishalperipherals",
    "amazon",
    "computech",
  ]
    .map((site) => sitePriceMap.get(site))
    .find((price) => price?.inStock);

  const margin = await getMargin(comp.category);

  // Prepare new prices
  const newCost = selectedPrice
    ? {
        mrp_price: addMargin(selectedPrice.mrp_price, margin),
        sale_price: addMargin(selectedPrice.sale_price, margin),
      }
    : {};
  // check if sale price is not lower than cost price for avs and digi product
  if (["avs", "digibuggy"].includes(comp.source)) {
    comp.needReview = !selectedPrice;
    if (
      Object.keys(newCost).length === 0 && // this will only run on if all scrapper say out of stock or fail
      comp.cost_price && // this if block ensure that if the sale price is above the cost price
      comp.sale_price < comp.cost_price // it will not change it
    ) {
      //Add 5% in cost price
      newCost.sale_price = addMargin(comp.cost_price, 5);
      newCost.mrp_price = addMargin(newCost.sale_price, 10);
    }
    if (selectedPrice && newCost.sale_price < comp.cost_price) {
      comp.needReview = true;
    }
  }

  if (selectedPrice) {
    const lastUpdate = comp.priceUpdatedByLink;
    if (
      !lastUpdate ||
      Date.now() - lastUpdate.getTime() >= Number(COOLDOWN_MS) * 12
    ) {
      comp.priceRecord.push(newCost.sale_price);
      if (comp.priceRecord.length > 90) {
        comp.priceRecord.shift();
      }
    }
  }
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    // i am updating priceUpdatedByLink when i am updating by link
    //even if the all sources listed it out of stock
    comp.set({ priceUpdatedByLink: new Date() });
    if (Object.keys(newCost).length !== 0) {
      comp.set({
        ...newCost,
      });
    }

    comp = await comp.save({ session });
    if (Object.keys(newCost).length !== 0) {
      await digibuggy.priceUpdateComp(
        comp.category,
        comp.unique_id,
        newCost.mrp_price,
        newCost.sale_price,
      );
    }
    try {
      await session.commitTransaction();
    } catch (err) {
      console.error(`ORPHAN on DigiBuggy, unique_id=${comp.unique_id}`, err);
      throw new AppError(
        "Product Price was Updated on DigiBuggy but failed to save locally. Needs manual sync.",
        500,
      );
    }
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    await session.endSession();
  }
  res.status(200).json({
    status: "success",
    message: "updated",
    data: {
      data: comp,
    },
  });
});

exports.updateStock = catchAsync(async (req, res, next) => {
  let comp = req.component;
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    comp.set(req.body);
    comp = await comp.save({ session });
    await digibuggy.outOfStock(comp.category, comp.unique_id);
    try {
      await session.commitTransaction();
    } catch (err) {
      console.error(`ORPHAN on DigiBuggy, unique_id=${comp.unique_id}`, err);
      throw new AppError(
        "Product Stock was Updated on DigiBuggy but failed to save locally. Needs manual sync.",
        500,
      );
    }
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    await session.endSession();
  }
  res.status(200).json({
    status: "success",
    message: "updated",
  });
});

exports.createPage = catchAsync(async (req, res, next) => {
  let comp = req.component;
  if (
    !Object.hasOwn(req.body, "cost_price") ||
    !Object.hasOwn(req.body, "source")
  ) {
    return next(new AppError("source and cost price are required", 400));
  }
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const link = await digibuggy.createPage(comp.category, comp.unique_id);
    comp.set({
      ...req.body,
      ...link,
      isWebsitePage: true,
    });
    comp = await comp.save({ session });
    try {
      await session.commitTransaction();
    } catch (err) {
      console.error(`ORPHAN on DigiBuggy, unique_id=${comp.unique_id}`, err);
      throw new AppError(
        "Product Page was Created on DigiBuggy but failed to save locally. Needs manual sync.",
        500,
      );
    }
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    await session.endSession();
  }
  res.status(200).json({
    status: "success",
    message: "updated",
  });
});

exports.deleteProduct = catchAsync(async (req, res, next) => {
  const comp = await Component.findById(req.params.id);
  if (!comp) {
    return next(new AppError("No Component Found", 404));
  }
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    await digibuggy.deleteComp(comp.category, comp.unique_id);
    await Component.findByIdAndDelete(req.params.id, { session });
    try {
      await session.commitTransaction();
    } catch (err) {
      console.error(`Deleted on DigiBuggy, unique_id=${comp.unique_id}`, err);
      throw new AppError(
        "Product was Deleted on DigiBuggy but failed to delete locally. Needs manual sync.",
        500,
      );
    }
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    await session.endSession();
  }
  res.status(204).json({
    status: "success",
    message: "Deleted",
  });
});

exports.reviewProduct = catchAsync(async (req, res, next) => {
  const comp = await Component.findById(req.params.id);
  if (!comp) {
    return next(new AppError("No Component Found", 404));
  }
  const { needReview } = req.body;
  comp.set({ needReview });
  await comp.save();
  res.status(200).json({
    status: "success",
    message: "Reviewed",
  });
});

exports.getAllComponents = handleFactory.getAll(Component);
