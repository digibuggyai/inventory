import { detectPriceSource } from "../gpu-inventory/priceSources";
import { parseRadiatorSupport } from "./cabinetFormConfig";

const FIELD_ORDER = [
  "name", "brand", "radiator_support", "mrp_price", "sale_price", "cost_price",
  "link_0", "link_1", "links",
];

export function validateCabinetForm(values, links, brands) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["mrp_price", "Enter the MRP."],
    ["sale_price", "Enter the quote price."],
  ];
  for (const [field, message] of required) {
    if (!String(values[field] ?? "").trim()) errors[field] = message;
  }

  if (values.brand.trim() && !brands.some(
    (brand) => brand.name.toLowerCase() === values.brand.trim().toLowerCase(),
  )) errors.brand = "Choose a brand from the list.";

  const rawRadiatorSupport = String(values.radiator_support ?? "").trim();
  if (rawRadiatorSupport) {
    const rawSizes = rawRadiatorSupport.split(",").map((size) => size.trim());
    const sizes = parseRadiatorSupport(rawRadiatorSupport);
    if (rawSizes.some((size) => !size) || sizes.some((size) => !Number.isFinite(size) || size <= 0)) {
      errors.radiator_support = "Enter positive radiator sizes separated by commas, such as 360, 280, 240.";
    } else if (sizes.map((size) => `${size}mm`).join(",").length > 50) {
      errors.radiator_support = "Combined radiator support must be no more than 50 characters.";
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

export function firstCabinetFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
