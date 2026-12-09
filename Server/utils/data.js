const mongoose = require("mongoose");
require("dotenv").config({ path: "../config.env" });

const Db = process.env.DATABASE.replace(
  "<db_password>",
  process.env.DATABASE_PASSWORD,
);

async function update() {
  try {
    await mongoose.connect(Db);

    console.log("Database Connected Successfully");
    const collection = mongoose.connection.db.collection("components");

    const result = await collection.updateMany(
      {
        category: "processors",
        "brand.name": { $exists: true },
        modelId: { $exists: true },
        "socket.socketName": { $exists: true },
      },
      [
        {
          $set: {
            unique_id: {
              $concat: [
                "$brand.name",
                "-",
                "$modelId",
                "-",
                "$socket.socketName",
              ],
            },
          },
        },
      ],
    );

    console.log("Matched:", result.matchedCount);
    console.log("Modified:", result.modifiedCount);
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
    console.log("\nDatabase connection closed.");
  }
}

update();
