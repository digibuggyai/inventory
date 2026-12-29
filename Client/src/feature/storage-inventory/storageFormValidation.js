import { detectPriceSource } from "../gpu-inventory/priceSources";
import {
  STORAGE_DEVICE_TYPES,
  STORAGE_PLACEMENTS,
  STORAGE_TYPES,
} from "./storageFormConfig";

const FIELD_ORDER = [
  "name",
  "brand",
  "type",
  "storage_type",
  "series",
  "capacity",
  "placement",
  "formFactor",
  "interface",
  "mrp_price",
  "sale_price",
  "cost_price",
  "link_0",
  "link_1",
  "links",
];

export function validateStorageForm(values, links, brands) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["type", "Choose a device type."],
    ["storage_type", "Choose SSD or HDD."],
    ["series", "Enter the storage series."],
    ["capacity", "Enter the capacity."],
    ["placement", "Choose internal or external placement."],
    ["formFactor", "Enter the form factor."],
    ["interface", "Enter the interface."],
    ["mrp_price", "Enter the MRP."],
    ["sale_price", "Enter the quote price."],
  ];

  for (const [field, message] of required) {
    if (!String(values[field] ?? "").trim()) errors[field] = message;
  }

  if (
    values.brand.trim() &&
    !brands.some((brand) => brand.name.toLowerCase() === values.brand.trim().toLowerCase())
  ) {
    errors.brand = "Choose a brand from the list.";
  }
  if (values.type && !STORAGE_DEVICE_TYPES.some(({ value }) => value === values.type)) {
    errors.type = "Choose Pre-built, NUC, or NAS.";
  }
  if (values.storage_type && !STORAGE_TYPES.some(({ value }) => value === values.storage_type)) {
    errors.storage_type = "Choose SSD or HDD.";
  }
  if (values.placement && !STORAGE_PLACEMENTS.some(({ value }) => value === values.placement)) {
    errors.placement = "Choose Internal or External.";
  }

  for (const field of ["mrp_price", "sale_price", "cost_price"]) {
    const raw = String(values[field] ?? "").trim();
    if (!raw) continue;
    const number = Number(raw);
    const label = field === "mrp_price" ? "MRP" : field === "sale_price" ? "Quote price" : "Minimum price";
    if (!Number.isFinite(number)) {
      errors[field] = `${label} must be a number.`;
    } else if (number <= 0) {
      errors[field] = `${label} must be greater than ₹0.`;
    }
  }

  if (
    !errors.mrp_price &&
    !errors.sale_price &&
    Number(values.sale_price) > Number(values.mrp_price)
  ) {
    errors.sale_price = "Quote price can't be higher than the MRP.";
  }

  const seenSources = new Set();
  links.forEach((link, index) => {
    if (!link.trim()) return;
    const source = detectPriceSource(link);
    if (!source) {
      errors[`link_${index}`] = "Enter an MD, Modx, Vishal, Amazon or Computech product link.";
    } else if (seenSources.has(source.siteName)) {
      errors[`link_${index}`] = `Only one ${source.label} link can be added.`;
    } else {
      seenSources.add(source.siteName);
    }
  });

  return errors;
}

export function firstStorageFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
