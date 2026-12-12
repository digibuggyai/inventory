const mongoose = require("mongoose");

const discrepancyItemSchema = new mongoose.Schema(
  {
    field: {
      type: String,
      required: true,
      enum: {
        values: ["name", "sale_price", "cost_price", "urls", "source", "other"],
        message: "{VALUE} field does not exist",
      },
      // name, quotePrice=>sale_price, minimumPrice=>cost_price, link => urls, other
    },

    wrong: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    correct: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    remark: {
      type: String,
      default: "",
    },
  },
  { _id: true },
);

const discrepancySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    componentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Component",
      required: true,
    },

    discrepancies: {
      type: [discrepancyItemSchema],
      required: true,
      validate: {
        validator: function (value) {
          return value.length >= 1;
        },
        message: "At least one discrepancy is required.",
      },
    },

    status: {
      type: String,
      enum: ["pending", "rejected", "resolved"],
      default: "pending",
    },
    reviewNote: String,
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
);
discrepancySchema.index({ userId: 1, createdAt: -1 }); // /mydiscrepancy
discrepancySchema.index({ status: 1, createdAt: -1 }); // admin list, ?status=pending

const Discrepancy = mongoose.model("Discrepancy", discrepancySchema);

module.exports = Discrepancy;
