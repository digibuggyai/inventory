const mongoose = require("mongoose");
const Component = require("./componentModel");

const monitorSchema = new mongoose.Schema({
  screen_size: {
    type: String,
    required: [true, "screen_size field can't be empty"],
    set: (value) => {
      if (!value) return value;
      return /inch/i.test(value) ? value : `${value} inch`;
    },
  },
  resolution: {
    type: String,
    required: [true, "resolution field can't be empty"],
  },
});

monitorSchema.pre("save", function () {
  // only used in our DB, DigiBuggy has no unique_id field for monitors
  this.unique_id = `${this.name}`;
});

const Monitor = Component.discriminator("monitor", monitorSchema);
module.exports = Monitor;
