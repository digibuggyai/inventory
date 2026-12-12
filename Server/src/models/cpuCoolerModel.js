const mongoose = require("mongoose");
const Component = require("./componentModel");

const cpuCoolerSchema = new mongoose.Schema({
  variant: {
    type: String,
    required: [true, "Varient field can't be empty"],
  },
  coolerType: {
    type: String,
    enum: {
      values: ["air", "liquid"],
      message:
        "{VALUE} is not the correct option , your option are Liquid , Air",
    },
    lowercase: true,
    required: [true, "Cooler Type field can't be empty"],
  },
  radiator_size: {
    type: String,
    default: null,
    lowercase: true,
  },
});

cpuCoolerSchema.pre("save", function () {
  this.unique_id = `${this.coolerType}-${this.variant}-${this.name}`;
});

const CpuCooler = Component.discriminator("cooler", cpuCoolerSchema);
module.exports = CpuCooler;
