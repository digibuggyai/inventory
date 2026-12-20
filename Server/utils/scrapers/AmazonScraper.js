const cheerio = require("cheerio");
const SiteScraper = require("./SiteScraper");
const { toPrice } = require("./priceText");

// amazon.in product pages (HTML).
class AmazonScraper extends SiteScraper {
  get siteName() {
    return "amazon";
  }

  parse(html) {
    const $ = cheerio.load(html);
    // only the main price box: the page has 55 prices, mostly ads and other products
    const box = $("#corePriceDisplay_desktop_feature_div");
    const stock = $("#availability span").first().text().trim().toLowerCase();
    return {
      sale_price: toPrice(
        box.find(".priceToPay .a-price-whole").first().text(),
      ),
      mrp_price: toPrice(box.find(".basisPrice .a-offscreen").first().text()),
      inStock: stock.startsWith("in stock") || /^only \d+ left/.test(stock),
    };
  }
}

module.exports = AmazonScraper;
