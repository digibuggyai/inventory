// Stores the server can scrape prices from (at most one link per store).
// Keep in sync with Server/src/config/sites.js
// `color` is each store's logo colour (sampled from their sites).
export const PRICE_SOURCES = [
  {
    siteName: "mdcomputers",
    label: "MD",
    color: "#E30613", // MD Computers red
    pattern: /^https?:\/\/(www\.)?mdcomputers\.in(\/|$)/i,
  },
  {
    siteName: "modxcomputers",
    label: "Modx",
    color: "#141414", // Modx site black
    initialColor: "#FF4B47", // red "M", like their logo
    // product pages only, not category pages
    pattern: /^https?:\/\/(www\.)?modxcomputers\.com\/product\/[^/?#]+/i,
  },
  {
    siteName: "vishalperipherals",
    label: "Vishal",
    color: "#311D72", // Vishal Peripherals indigo
    pattern: /^https?:\/\/(www\.)?vishalperipherals\.com(\/|$)/i,
  },
  {
    siteName: "amazon",
    label: "Amazon",
    color: "#C45500", // Amazon dark orange (white text stays readable)
    // must include the 10-character product ID after /dp/ or /gp/product/
    pattern: /^https?:\/\/(www\.)?amazon\.in\/(.*\/)?(dp|gp\/product)\/[A-Z0-9]{10}/i,
  },
  {
    siteName: "computech",
    label: "Computech",
    badge: "CTech", // "Computech" is too wide for the price column badge
    color: "#1A1A1A", // Computech logo black
    accent: "#F32122", // red strip at the end, like the red "E" in their logo
    // product pages only, not category pages
    pattern: /^https?:\/\/(www\.)?computechstore\.in\/product\/[^/?#]+/i,
  },
];

// "MD, Modx, Vishal, Amazon or Computech", for messages
export const PRICE_SOURCE_NAMES = PRICE_SOURCES.map((source) => source.label)
  .join(", ")
  .replace(/, ([^,]*)$/, " or $1");

export const LINK_SLOTS = PRICE_SOURCES.length; // one input per store

export function detectPriceSource(link) {
  const value = String(link ?? "").trim();
  if (!value) return null;
  return PRICE_SOURCES.find((source) => source.pattern.test(value)) ?? null;
}

export const emptyLinks = () => Array(LINK_SLOTS).fill("");

// Saved product links as a fixed-size list: `urls` (current schema) or `url` (older records).
export function getSavedLinks(gpu) {
  const saved = Array.isArray(gpu?.urls) ? gpu.urls : gpu?.url;
  const links = Array.isArray(saved)
    ? saved.map((ref) => String(ref?.link ?? ref?.site ?? "").trim()).filter(Boolean)
    : [];
  return [...links, ...emptyLinks()].slice(0, LINK_SLOTS);
}
