// this component does not contains
//unique id
//thats why this will be handled in a different way
// this component does not contains
//unique id on DigiBuggy Site
//thats why this will be handled in a different way
const mongoose = require("mongoose");
const Component = require("./componentModel");

const cabinetSchema = new mongoose.Schema({
  radiator_support: {
    type: [Number], // [360, 280, 240, 140, 120] -> site gets "360mm,280mm,..."
    default: [],
    validate: [
      {
        validator: (arr) => arr.every((size) => size > 0),
        message: "Radiator size must be a positive number",
      },
      {
        validator: (arr) => arr.map((s) => `${s}mm`).join(",").length <= 50,
        message: "Radiator support can't be more than 50 characters",
      },
    ],
  },
});

cabinetSchema.pre("save", function () {
  // only used in our DB, DigiBuggy has no unique_id field for cabinets
  this.unique_id = `${this.name}`;
});

const Cabinet = Component.discriminator("cabinet", cabinetSchema);
module.exports = Cabinet;
