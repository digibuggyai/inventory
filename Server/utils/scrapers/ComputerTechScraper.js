const cheerio = require("cheerio");
const SiteScraper = require("./SiteScraper");
const { toPrice } = require("./priceText");

// computechstore.in product pages (custom Django site, not Shopify).
// Price and stock come from the JSON-LD block, MRP from the crossed-out price.
class ComputechScraper extends SiteScraper {
  get siteName() {
    return "computech";
  }

  parse(html) {
    const $ = cheerio.load(html);
    const offer = ComputechScraper.#readOffer($);
    // only the main product box (the one with the <h1>),
    // so "Related Products" prices are ignored
    const mainBox = $("h1").closest("div.shadow-sm");
    return {
      sale_price: toPrice(offer?.price),
      mrp_price: toPrice(mainBox.find("span.line-through").first().text()),
      inStock: /InStock/i.test(offer?.availability ?? ""),
    };
  }

  // The page has two JSON-LD blocks; only the "Product" one has the offer.
  static #readOffer($) {
    let offer = null;
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const data = JSON.parse($(el).text());
        if (data["@type"] === "Product") {
          offer = data.offers;
          return false; // stop looping
        }
      } catch {
        // malformed JSON-LD block, try the next one
      }
    });
    return offer;
  }
}

module.exports = ComputechScraper;
