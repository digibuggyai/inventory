const mongoose = require("mongoose");
require("dotenv").config({ path: "../config.env" });
const Margin = require("../src/models/marginModel");
const categories = [
  "gpu",
  "ram",
  "storage",
  "psu",
  "processor",
  "motherboard",
  "cooler",
  "cabinet",
];

const Db = process.env.DATABASE.replace(
  "<db_password>",
  process.env.DATABASE_PASSWORD,
);

(async () => {
  await mongoose.connect(Db); // use your env var name
  for (const category of categories) {
    await Margin.updateOne(
      { category },
      { $setOnInsert: { category, margin: 2 } }, // only creates missing ones
      { upsert: true },
    );
  }
  console.log("margins seeded");
  await mongoose.disconnect();
})();
