// Renames the stored `category` of every product to match its API route name.
//   node scripts/migrateCategories.js            -> dry run, shows what would change
//   node scripts/migrateCategories.js --apply    -> renames old -> new
//   node scripts/migrateCategories.js --revert   -> renames new -> old (undo)
// Run from the Server folder. Back up the components collection first.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../config.env") });
const mongoose = require("mongoose");

// old category (DigiBuggy name) -> new category (API route name)
const RENAMES = {
  graphics_cards: "gpu",
  "ram-modules": "ram",
  storage_devices: "storage",
  power_supply_units: "psu",
  processors: "processor",
  motherboards: "motherboard",
  cooling_systems: "cooler",
  cabinates: "cabinet",
};

const apply = process.argv.includes("--apply");
const revert = process.argv.includes("--revert");

(async function migrate() {
  const Db = process.env.DATABASE.replace(
    "<db_password>",
    process.env.DATABASE_PASSWORD,
  );
  await mongoose.connect(Db);
  const components = mongoose.connection.db.collection("components");

  const pairs = Object.entries(RENAMES).map(([oldName, newName]) =>
    revert ? [newName, oldName] : [oldName, newName],
  );

  console.log(apply || revert ? "MODE: write" : "MODE: dry run (nothing is changed)");
  for (const [from, to] of pairs) {
    const count = await components.countDocuments({ category: from });
    console.log(`${from} -> ${to}: ${count}`);
  }

  if (apply || revert) {
    // all renames succeed together or none do
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const [from, to] of pairs) {
          await components.updateMany(
            { category: from },
            { $set: { category: to } },
            { session },
          );
        }
      });
      console.log("Done.");
    } finally {
      await session.endSession();
    }
  }

  console.log("Now in the database:");
  console.log(
    await components
      .aggregate([
        { $group: { _id: "$category", n: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
  );
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error("Migration failed, nothing was changed:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
