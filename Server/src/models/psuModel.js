const mongoose = require("mongoose");
const Component = require("./componentModel");

const psuSchema = new mongoose.Schema({
  wattage: {
    type: Number,
    required: [true, "Wattage field can't be empty"],
  },
  efficiency_rating: {
    type: String,
    required: [true, "Efficiency Rating Field can't be empty"],
    lowercase: true,
  },
  model: {
    type: String,
    required: [true, "Model field can't be empty"],
  },
  formFactor: {
    type: String,
    required: [true, "Form Factor Field can't be empty"],
  },
  modularity: {
    type: String,
    required: [true, "Modularity Field can't be empty"],
  },
});

psuSchema.pre("save", function () {
  this.unique_id = `${this.brand.name}-${this.model}-${this.formFactor}-${this.modularity}-${this.wattage}-${this.efficiency_rating}`;
});

const PSU = (module.exports = Component.discriminator(
  "psu",
  psuSchema,
));
module.exports = PSU;
