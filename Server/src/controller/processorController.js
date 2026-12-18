const Processor = require("../models/processorModel");
const handleFactory = require("../controller/handleFactory");

exports.getAllProcessor = handleFactory.getAll(Processor);

exports.getProcessor = handleFactory.getOne(Processor);

exports.addProcessor = handleFactory.createOne(Processor, (newProcessor) => ({
  name: newProcessor.name,
  brand_id: newProcessor.brand.id,
  unique_id: newProcessor.unique_id,
  mrp_price: newProcessor.mrp_price,
  sale_price: newProcessor.sale_price,
  //these above need to be rafactor into factory fucntion itself
  socket_id: newProcessor.socket.socket_id,
  modelId: newProcessor.modelId,
  cpu: newProcessor.cpu,
  core_count: newProcessor.core_count,
  thread_count: newProcessor.thread_count,
  single_core_score: newProcessor.single_core_score,
  multi_core_score: newProcessor.multi_core_score,
}));

exports.updateProcessor = handleFactory.updateOne(
  Processor,
  [
    "socket",
    "modelId",
    "cpu",
    "core_count",
    "thread_count",
    "single_core_score",
    "multi_core_score",
  ],
  (updateProcessor, DigiBuggyData = {}) => {
    return {
      name: DigiBuggyData.name ?? updateProcessor.name,
      brand_id: DigiBuggyData.brand_id ?? updateProcessor.brand?.id,
      old_unique_id: DigiBuggyData.unique_id,
      unique_id: updateProcessor.unique_id,
      mrp_price: DigiBuggyData.mrp_price ?? updateProcessor.mrp_price,
      sale_price: DigiBuggyData.sale_price ?? updateProcessor.sale_price,
      //these above need to be rafactor into factory fucntion itself
      multi_core_score:
        DigiBuggyData.multi_core_score ?? updateProcessor.multi_core_score,
      single_core_score:
        DigiBuggyData.single_core_score ?? updateProcessor.single_core_score,
      thread_count: DigiBuggyData.thread_count ?? updateProcessor.thread_count,
      core_count: DigiBuggyData.core_count ?? updateProcessor.core_count,
      cpu: DigiBuggyData.cpu ?? updateProcessor.cpu,
      socket_id: DigiBuggyData.socket_id ?? updateProcessor.socket.socket_id,
      modelId: DigiBuggyData.modelId ?? updateProcessor.modelId,
    };
  },
);
