const mongoose = require("mongoose");
const Component = require("./componentModel");

const processorSchema = new mongoose.Schema({
  socket: {
    socketName: {
      type: String,
      required: [true, "Socket Name field can't be empty"],
    },
    socket_id: {
      type: Number,
      required: [true, "Socket Id field can't be empty"],
    },
  },
  modelId: {
    type: String,
    required: [true, "Model Id field can't be empty"],
  },
});

processorSchema.pre("save", function () {
  this.unique_id = `${this.brand.name}-${this.modelId}-${this.socket.socketName}`;
});

const Processor = (module.exports = Component.discriminator(
  "processor",
  processorSchema,
));
module.exports = Processor;
