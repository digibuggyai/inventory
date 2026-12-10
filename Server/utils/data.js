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
        category: "motherboards",
        "urls.siteName": "vishalperipherals",
      },
      [
        {
          $set: {
            urls: {
              $map: {
                input: "$urls",
                as: "url",
                in: {
                  $cond: [
                    { $eq: ["$$url.siteName", "vishalperipherals"] },
                    {
                      $mergeObjects: [
                        "$$url",
                        {
                          link: {
                            $let: {
                              vars: {
                                cleanUrl: {
                                  $arrayElemAt: [
                                    { $split: ["$$url.link", "?"] },
                                    0,
                                  ],
                                },
                              },
                              in: {
                                $cond: [
                                  {
                                    $regexMatch: {
                                      input: "$$cleanUrl",
                                      regex: "\\.js$",
                                    },
                                  },
                                  "$$cleanUrl",
                                  { $concat: ["$$cleanUrl", ".js"] },
                                ],
                              },
                            },
                          },
                        },
                      ],
                    },
                    "$$url",
                  ],
                },
              },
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
