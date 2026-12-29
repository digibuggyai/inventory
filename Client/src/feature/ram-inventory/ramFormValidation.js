import { detectPriceSource } from "../gpu-inventory/priceSources";
import { RAM_DEVICE_TYPES, RAM_TYPES } from "./ramFormConfig";

const FIELD_ORDER = [
  "name",
  "brand",
  "type",
  "ramType",
  "capacity",
  "speed",
  "ramSeries",
  "mrp_price",
  "sale_price",
  "cost_price",
  "link_0",
  "link_1",
  "links",
];

export function validateRamForm(values, links, brands) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["type", "Choose a device type."],
    ["ramType", "Choose a RAM type."],
    ["capacity", "Enter the capacity in GB."],
    ["speed", "Enter the RAM speed in MHz."],
    ["ramSeries", "Enter the RAM series."],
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
  if (
    values.type &&
    !RAM_DEVICE_TYPES.some((option) => option.value === values.type)
  ) {
    errors.type = "Choose Pre-built or NUC.";
  }
  if (
    values.ramType &&
    !RAM_TYPES.some((option) => String(option.type_id) === values.ramType)
  ) {
    errors.ramType = "Choose a RAM type from the list.";
  }

  for (const field of ["capacity", "speed"]) {
    const raw = values[field].trim();
    if (!raw) continue;
    const number = Number(raw);
    if (!Number.isFinite(number) || number <= 0) {
      errors[field] = `${field === "capacity" ? "Capacity" : "Speed"} must be a positive number.`;
    } else if (field === "capacity" && !Number.isInteger(number)) {
      errors[field] = "Capacity must be a whole number of GB.";
    }
  }

  for (const field of ["mrp_price", "sale_price", "cost_price"]) {
    const raw = values[field].trim();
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

export function firstRamFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
