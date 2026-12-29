const sites = [
  {
    siteName: "mdcomputers",
    pattern: /^https?:\/\/(www\.)?mdcomputers\.in(\/|$)/i,
    toStoredLink: (link) => link,
  },
  {
    siteName: "vishalperipherals",
    pattern: /^https?:\/\/(www\.)?vishalperipherals\.com(\/|$)/i,
    // Shopify product JSON lives at "<product url>.js"
    toStoredLink: (link) => {
      const cleanLink = link.split("?")[0];
      return cleanLink.endsWith(".js") ? cleanLink : `${cleanLink}.js`;
    },
  },
  {
    siteName: "amazon",
    pattern:
      /^https?:\/\/(www\.)?amazon\.in\/(.*\/)?(dp|gp\/product)\/[A-Z0-9]{10}/i,
    toStoredLink: (link) =>
      link.match(/^.*?\/(dp|gp\/product)\/[A-Z0-9]{10}/i)[0],
  },
  {
    siteName: "computech",
    // only product pages, not category pages
    pattern: /^https?:\/\/(www\.)?computechstore\.in\/product\/[^/?#]+/i,
    toStoredLink: (link) => link.split(/[?#]/)[0],
  },
  {
    siteName: "modxcomputers",
    pattern: /^https?:\/\/(www\.)?modxcomputers\.com\/product\/[^/?#]+/i,
    toStoredLink: (link) => link.split(/[?#]/)[0],
  },
];

module.exports = sites;
