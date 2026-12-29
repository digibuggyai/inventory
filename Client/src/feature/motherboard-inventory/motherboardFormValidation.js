import { detectPriceSource } from "../gpu-inventory/priceSources";

const FIELD_ORDER = [
  "name", "brand", "socket", "chipset", "ramType", "mrp_price", "sale_price",
  "cost_price", "link_0", "link_1", "links",
];

export function validateMotherboardForm(values, links, brands, sockets, ramTypes) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["socket", "Choose a socket."],
    ["chipset", "Enter the chipset."],
    ["ramType", "Choose a RAM type."],
    ["mrp_price", "Enter the MRP."],
    ["sale_price", "Enter the quote price."],
  ];

  for (const [field, message] of required) {
    if (!String(values[field] ?? "").trim()) errors[field] = message;
  }

  if (values.brand.trim() && !brands.some(
    (brand) => brand.name.toLowerCase() === values.brand.trim().toLowerCase(),
  )) errors.brand = "Choose a brand from the list.";
  if (values.socket && !sockets.some((socket) => String(socket.socket_id) === values.socket)) {
    errors.socket = "Choose a socket from the list.";
  }
  if (values.ramType && !ramTypes.some((type) => String(type.type_id) === values.ramType)) {
    errors.ramType = "Choose a RAM type from the list.";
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

export function firstMotherboardFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
