const mongoose = require("mongoose");
const Component = require("./componentModel");

const gpuSchema = new mongoose.Schema({
  chipset: {
    type: String, // "rtx 3060 , radeon rx 580"
    required: [true, "chipset Field can't be Empty"],
    lowercase: true,
  },
  memory_type: {
    type: String, // "gddr7 ddr4 etc"
    required: [true, "Memory type Field can't be Empty"],
    lowercase: true,
  },
  memory_size: {
    type: Number,
    required: [true, "Memory Size Field can't be Empty"],
  },
  edition: {
    type: String, // "OC LHR"
    required: [true, "Edition Field can't be Empty"],
    lowercase: true,
    default: "standard",
  },
  cardLineUp: {
    type: String, //
    required: [true, "Card Line UP Field can't be Empty"],
    lowercase: true,
  },
});

gpuSchema.pre("save", function () {
  this.unique_id = `${this.brand.name}-${this.chipset}-${this.memory_size}-${this.memory_type}-${this.cardLineUp}-${this.edition}`;
});

const GPU = (module.exports = Component.discriminator(
  "gpu",
  gpuSchema,
));
module.exports = GPU;
