const mongoose = require("mongoose");

const marginSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      unique: true,
      enum: [
        "gpu",
        "ram",
        "storage",
        "psu",
        "processor",
        "motherboard",
        "cooler",
        "cabinet",
        "monitor",
      ],
    },
    margin: { type: Number, required: true, min: -99, max: 100 }, // percent
  },
  { timestamps: true },
);

const Margin = mongoose.model("Margin", marginSchema);

module.exports = Margin;
