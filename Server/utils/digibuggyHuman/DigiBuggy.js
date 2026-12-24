const dotenv = require("dotenv");
const path = require("path");
const AppError = require("../AppError");
dotenv.config({
  path: path.resolve(__dirname, "../../config.env"),
});

const Session = require("./Session");
const GPU = require("./components/GPU");
const RAM = require("./components/RAM");
const Storage = require("./components/Storage");
const PSU = require("./components/PSU");
const Processor = require("./components/Processor");
const MotherBoard = require("./components/MotherBoard");
const Cooler = require("./components/Cooler");
const Cabinet = require("./components/Cabinet");
const Monitor = require("./components/Monitor");

// category names stored in the DB; each one is also a property below
const CATEGORIES = [
  "gpu",
  "ram",
  "storage",
  "psu",
  "processor",
  "motherboard",
  "cooler",
  "cabinet",
  "monitor",
];

class DigiBuggy {
  #session = new Session(
    process.env.EMAIL,
    process.env.PASSWORD,
    process.env.BASE_URL,
  );
  gpu = new GPU(this.#session);
  ram = new RAM(this.#session);
  storage = new Storage(this.#session);
  psu = new PSU(this.#session);
  processor = new Processor(this.#session);
  motherboard = new MotherBoard(this.#session);
  cooler = new Cooler(this.#session);
  cabinet = new Cabinet(this.#session);
  monitor = new Monitor(this.#session);

  async doLogin() {
    return await this.#session.connect();
  }
  // returns the component class for a category, e.g. "gpu" -> this.gpu
  #comp(category) {
    if (!CATEGORIES.includes(category)) {
      throw new AppError("Unsupported Category", 400);
    }
    return this[category]; // same as this.category
  }
  async createComp(category, body = {}) {
    return await this.#comp(category).create(body);
  }
  async outOfStock(category, unique_id) {
    return await this.#comp(category).stock(unique_id);
  }
  async editComp(category, body = {}) {
    return await this.#comp(category).edit(body);
  }
  async deleteComp(category, unique_id) {
    return await this.#comp(category).delete(unique_id);
  }
  async createPage(category, unique_id) {
    return await this.#comp(category).page(unique_id);
  }
  async priceUpdateComp(category, unique_id, mrp_price, sale_price) {
    return await this.#comp(category).price(unique_id, mrp_price, sale_price);
  }
}

module.exports = new DigiBuggy();
