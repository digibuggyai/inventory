const cheerio = require("cheerio");
const SiteScraper = require("./SiteScraper");
const { toPrice } = require("./priceText");

// mdcomputers.in product pages (HTML).
class MdComputersScraper extends SiteScraper {
  get siteName() {
    return "mdcomputers";
  }

  parse(html) {
    const $ = cheerio.load(html);
    // No discount -> the page shows only one plain ".price" instead of special-price
    const saleText =
      $(".price-box .special-price").first().text() ||
      $(".price-box .price").first().text();
    return {
      sale_price: toPrice(saleText),
      mrp_price: toPrice($(".price-box .price-old").first().text()),
      inStock: MdComputersScraper.#readStock($),
    };
  }

  // Primary source: the "Availability:" row. Fallback: JSON-LD offers.availability.
  static #readStock($) {
    let inStock = null;

    $(".product-status li").each((_, el) => {
      const label = $(el).find("span").first().text().trim().toLowerCase();
      if (!label.startsWith("availability")) return;
      const value = $(el).find("span.base-color").text().trim().toLowerCase();
      inStock = value.includes("in stock");
      return false; // stop looping
    });
    if (inStock !== null) return inStock;

    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const availability = JSON.parse($(el).text())?.offers?.availability;
        if (availability) {
          inStock = !/OutOfStock/i.test(availability);
          return false;
        }
      } catch {
        // malformed JSON-LD block, try the next one
      }
    });

    // Not shown anywhere: treat as out of stock rather than guess
    return inStock ?? false;
  }
}

module.exports = MdComputersScraper;
