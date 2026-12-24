const Monitor = require("../models/monitorModel");
const handleFactory = require("../controller/handleFactory");

exports.getAllMonitor = handleFactory.getAll(Monitor);

exports.getMonitor = handleFactory.getOne(Monitor);

exports.addMonitor = handleFactory.createOne(Monitor, (newMonitor) => ({
  name: newMonitor.name,
  brand_id: newMonitor.brand.id,
  mrp_price: newMonitor.mrp_price,
  sale_price: newMonitor.sale_price,
  //these above need to be rafactor into factory fucntion itself
  screen_size: newMonitor.screen_size,
  resolution: newMonitor.resolution,
}));

exports.updateMonitor = handleFactory.updateOne(
  Monitor,
  ["screen_size", "resolution"],
  (updateMonitor, DigiBuggyData = {}) => {
    return {
      name: DigiBuggyData.name ?? updateMonitor.name,
      brand_id: DigiBuggyData.brand_id ?? updateMonitor.brand?.id,
      old_unique_id: DigiBuggyData.unique_id,
      mrp_price: DigiBuggyData.mrp_price ?? updateMonitor.mrp_price,
      sale_price: DigiBuggyData.sale_price ?? updateMonitor.sale_price,
      //these above need to be rafactor into factory fucntion itself
      screen_size: DigiBuggyData.screen_size ?? updateMonitor.screen_size,
      resolution: DigiBuggyData.resolution ?? updateMonitor.resolution,
    };
  },
);
