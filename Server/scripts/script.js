// Renames the stored `category` of every product to match its API route name.
//   node scripts/migrateCategories.js            -> dry run, shows what would change
//   node scripts/migrateCategories.js --apply    -> renames old -> new
//   node scripts/migrateCategories.js --revert   -> renames new -> old (undo)
// Run from the Server folder. Back up the components collection first.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../config.env") });
const mongoose = require("mongoose");

async function main(params) {
  const Db = process.env.DATABASE.replace(
    "<db_password>",
    process.env.DATABASE_PASSWORD,
  );
  await mongoose.connect(Db);

  const components = mongoose.connection.db.collection("components");
  const data = await components.find({}).toArray();

  await mongoose.disconnect();
}
main();
