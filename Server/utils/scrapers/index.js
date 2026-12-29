// Wires the scrapers together once, sharing one browser-impersonating client.
// To support a new site: write a SiteScraper subclass and register it here.
const HttpClient = require("./HttpClient");
const ScraperRegistry = require("./ScraperRegistry");
const MdComputersScraper = require("./MdComputersScraper");
const VishalScraper = require("./VishalScraper");
const AmazonScraper = require("./AmazonScraper");
const ComputechScraper = require("./ComputerTechScraper");
const ModxScrapper = require("./ModxScrapper");

const http = new HttpClient({ browser: "firefox", timeout: 10_000 });

const registry = new ScraperRegistry()
  .register("mdcomputers", new MdComputersScraper(http))
  .register("vishalperipherals", new VishalScraper(http))
  .register("amazon", new AmazonScraper(http))
  .register("computech", new ComputechScraper(http))
  .register("modxcomputers", new ModxScrapper(http));

module.exports = registry;
