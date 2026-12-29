const cheerio = require("cheerio");
const SiteScraper = require("./SiteScraper");
const { toPrice } = require("./priceText");

class ModxScrapper extends SiteScraper {
  get siteName() {
    return "modxcomputers";
  }

  parse(html) {
    const $ = cheerio.load(html);
    //only select the main price box
    const box = $('[class*="ProductDetail_price-main__"]');
    const stock =
      $(
        '[class*="ProductDetail_stock-row__"] [class*="ProductDetail_stock-in__"]',
      ).length > 0;
    return {
      sale_price: toPrice(box.find("b").first().text()),
      mrp_price: toPrice(box.find("s").first().text()),
      inStock: stock,
    };
  }
}

module.exports = ModxScrapper;
