import { detectPriceSource } from "../gpu-inventory/priceSources";
import { findResolution } from "./monitorFormConfig";

const FIELD_ORDER = [
  "name", "brand", "screen_size", "resolution", "mrp_price", "sale_price", "cost_price",
  "link_0", "link_1", "link_2", "link_3", "links",
];

export function validateMonitorForm(values, links, brands, resolutions) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["screen_size", "Enter the screen size."],
    ["resolution", "Choose a resolution."],
    ["mrp_price", "Enter the MRP."],
    ["sale_price", "Enter the quote price."],
  ];
  for (const [field, message] of required) {
    if (!String(values[field] ?? "").trim()) errors[field] = message;
  }

  if (values.brand.trim() && !brands.some(
    (brand) => brand.name.toLowerCase() === values.brand.trim().toLowerCase(),
  )) errors.brand = "Choose a brand from the list.";

  if (!errors.resolution && !findResolution(values.resolution, resolutions)) {
    errors.resolution = "Choose a resolution from the list.";
  }

  if (!errors.screen_size) {
    const size = Number(values.screen_size);
    if (!Number.isFinite(size) || size <= 0 || size > 100) {
      errors.screen_size = "Enter the size in inches, such as 24 or 27.";
    }
  }

  for (const field of ["mrp_price", "sale_price", "cost_price"]) {
    const raw = String(values[field] ?? "").trim();
    if (!raw) continue;
    const amount = Number(raw);
    const label = field === "mrp_price" ? "MRP" : field === "sale_price" ? "Quote price" : "Minimum price";
    if (!Number.isFinite(amount)) errors[field] = `${label} must be a number.`;
    else if (amount <= 0) errors[field] = `${label} must be greater than ₹0.`;
  }

  if (!errors.mrp_price && !errors.sale_price && Number(values.sale_price) > Number(values.mrp_price)) {
    errors.sale_price = "Quote price can't be higher than the MRP.";
  }

  const seenSources = new Set();
  links.forEach((link, index) => {
    if (!link.trim()) return;
    const source = detectPriceSource(link);
    if (!source) errors[`link_${index}`] = "Enter an MD, Modx, Vishal, Amazon or Computech product link.";
    else if (seenSources.has(source.siteName)) errors[`link_${index}`] = `Only one ${source.label} link can be added.`;
    else seenSources.add(source.siteName);
  });
  return errors;
}

export function firstMonitorFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
