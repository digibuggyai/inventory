import { buildChangedPayload } from "../../lib/changed-payload";
import { emptyLinks, getSavedLinks } from "../gpu-inventory/priceSources";

const text = (value) => (value == null ? "" : String(value));

// the server saves "27 inch", the form and table only need "27"
export const screenSizeNumber = (value) => text(value).replace(/\s*inch(es)?\s*$/i, "").trim();

export const MONITOR_RESOLUTIONS = [
  "900p (HD+)",
  "1024p (SXGA)",
  "1080p (Full HD)",
  "1200p (WUXGA)",
  "1440p (QHD / 2K)",
  "1600p (WQXGA)",
  "2160p (4K UHD)",
  "4K+ (3840x2560)",
  "5K (UHD+)",
];

// typed text -> the exact option, so "1080P (full hd)" is saved like the others
export const findResolution = (value, options = MONITOR_RESOLUTIONS) =>
  options.find((option) => option.toLowerCase() === text(value).trim().toLowerCase());

export function getInitialMonitorValues(monitor) {
  return {
    brand: text(typeof monitor?.brand === "object" ? monitor.brand?.name : monitor?.brand),
    name: text(monitor?.name),
    screen_size: screenSizeNumber(monitor?.screen_size),
    resolution: text(monitor?.resolution),
    mrp_price: text(monitor?.mrp_price ?? monitor?.mrp),
    sale_price: text(monitor?.sale_price ?? monitor?.salePrice),
    cost_price: text(monitor?.cost_price),
  };
}

export function getInitialMonitorLinks(monitor) {
  return monitor ? getSavedLinks(monitor) : emptyLinks();
}

export function buildMonitorPayload(values, links, brands) {
  const brand = brands.find(
    (option) => option.name.toLowerCase() === values.brand.trim().toLowerCase(),
  );
  if (!brand) throw new Error("Choose a brand from the list.");

  const payload = {
    brand: { id: brand.id, name: brand.name },
    name: values.name.trim(),
    mrp_price: Number(values.mrp_price),
    sale_price: Number(values.sale_price),
    screen_size: `${Number(values.screen_size)} inch`, // same format as the server
    resolution: findResolution(values.resolution) ?? values.resolution.trim(),
    urls: links.map((link) => link.trim()).filter(Boolean),
  };
  const costPrice = values.cost_price.trim();
  if (costPrice) payload.cost_price = Number(costPrice);
  return payload;
}

export function buildMonitorPatchPayload(values, links, brands, originalValues, originalLinks) {
  return buildChangedPayload(
    buildMonitorPayload(originalValues, originalLinks, brands),
    buildMonitorPayload(values, links, brands),
  );
}
