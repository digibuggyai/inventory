const SiteScraper = require("./SiteScraper");

// vishalperipherals.com is a Shopify store. Its "/products/<handle>.js"
// endpoint returns JSON with the real stock flag (`available`) and prices
// in paise. (The "outofstock" tag on that store is stale, so it is ignored.)
class VishalScraper extends SiteScraper {
  get siteName() {
    return "vishalperipherals";
  }

  headers() {
    return {
      accept: "application/json, text/javascript, */*; q=0.01",
      "accept-language": "en-IN,en;q=0.9",
      referer: "https://vishalperipherals.com/collections/graphic-cards",
    };
  }

  // Stored links already end in ".js" (see linkAcceptorMiddleware),
  // so the base class can request them as-is.
  parse(body) {
    let product;
    try {
      product = JSON.parse(body);
    } catch {
      return {}; // not JSON (blocked / wrong page) -> base class reports it
    }
    const sale_price = VishalScraper.#fromPaise(product.price);
    let mrp_price = VishalScraper.#fromPaise(product.compare_at_price);
    if (sale_price === mrp_price) {
      mrp_price = Math.floor(mrp_price * 1.1);
    }
    return {
      sale_price,
      mrp_price,
      inStock: product.available === true,
    };
  }

  static #fromPaise(value) {
    return Number.isFinite(value) && value > 0 ? value / 100 : null;
  }
}

module.exports = VishalScraper;
