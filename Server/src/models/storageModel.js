const mongoose = require("mongoose");
const Component = require("./componentModel");

const storageSchema = new mongoose.Schema({
  type: {
    type: String, // Device Type
    required: [true, "Device Type can't be Empty"],
    enum: ["pre-built", "nuc", "nas"],
    lowercase: true,
  },
  storage_type: {
    type: String,
    required: [true, "Storage Type can't be Empty"],
    enum: ["SSD", "HDD"],
    uppercase: true, // value are always converted to uppercase
  },
  capacity: {
    type: String,
    required: [true, "capacity Field can't be Empty"],
  },
  placement: {
    type: String,
    required: [true, "Placement Field can't be Empty"],
    enum: ["internal", "external"],
    lowercase: true,
  },
  formFactor: {
    type: String, //
    required: [true, "formFactor Field can't be Empty"],
    lowercase: true,
  },
  interface: {
    type: String,
    required: [true, "interface field can't be empty"],
    lowercase: true,
  },
  series: {
    type: String,
    required: [true, "Series can't be Empty"],
    trim: true,
  },
});

storageSchema.pre("save", function () {
  this.unique_id = `${this.type}-${this.brand.name}-${this.storage_type}-${this.placement}-${this.series}-${this.capacity}-${this.formFactor}-${this.interface}`;
});

const Storage = (module.exports = Component.discriminator(
  "storage",
  storageSchema,
));
module.exports = Storage;
