import { detectPriceSource } from "../gpu-inventory/priceSources";

const FIELD_ORDER = [
  "name", "brand", "modelId", "socket", "cpu", "core_count", "thread_count",
  "single_core_score", "multi_core_score", "mrp_price", "sale_price", "cost_price",
  "link_0", "link_1", "links",
];

const SPEC_NUMBERS = [
  ["core_count", "Cores"],
  ["thread_count", "Threads"],
  ["single_core_score", "Single-core score"],
  ["multi_core_score", "Multi-core score"],
];

export function validateProcessorForm(values, links, brands, sockets) {
  const errors = {};
  const required = [
    ["name", "Enter the product name."],
    ["brand", "Choose a brand."],
    ["modelId", "Enter the processor model ID."],
    ["socket", "Choose a socket."],
    ["cpu", "Enter the CPU name."],
    ["core_count", "Enter the number of cores."],
    ["thread_count", "Enter the number of threads."],
    ["single_core_score", "Enter the single-core score."],
    ["multi_core_score", "Enter the multi-core score."],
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

  for (const [field, label] of SPEC_NUMBERS) {
    if (errors[field]) continue;
    const raw = String(values[field]).trim();
    if (!/^\d+$/.test(raw) || Number(raw) < 1) {
      errors[field] = `${label} must be a whole number, 1 or more.`;
    }
  }
  if (!errors.core_count && !errors.thread_count && Number(values.thread_count) < Number(values.core_count)) {
    errors.thread_count = "Threads can't be fewer than cores.";
  }
  if (!errors.single_core_score && !errors.multi_core_score && Number(values.multi_core_score) < Number(values.single_core_score)) {
    errors.multi_core_score = "Multi-core score can't be lower than single-core. Check they aren't swapped.";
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

export function firstProcessorFormError(errors) {
  return FIELD_ORDER.find((field) => errors[field]);
}
