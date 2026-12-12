const mongoose = require("mongoose");
const Component = require("./componentModel");

const ramSchema = new mongoose.Schema({
  type: {
    type: String, // Device Type
    required: [true, "Device Type can't be Empty"],
    enum: ["pre-built", "nuc"],
    lowercase: true,
  },
  ramType: {
    typeName: {
      type: String,
      required: true,
    },
    type_id: {
      type: Number,
      required: true,
    },
  },
  capacity: {
    type: Number,
    required: [true, "capacity Field can't be Empty"],
  },
  speed: {
    type: Number,
    required: [true, "Speed Field can't be Empty"],
    lowercase: true,
  },
  ramSeries: {
    type: String, //
    required: [true, "Ram Series Field can't be Empty"],
    lowercase: true,
  },
});

ramSchema.pre("save", function () {
  this.unique_id = `${this.type}-${this.brand.name}-${this.ramType.typeName}-${this.ramSeries}-${this.capacity}-${this.speed}`;
});

const RAM = (module.exports = Component.discriminator(
  "ram",
  ramSchema,
));
module.exports = RAM;
