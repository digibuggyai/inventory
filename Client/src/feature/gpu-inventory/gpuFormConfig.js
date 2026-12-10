// Field definitions and helpers for the Add / Edit GPU form.
import { buildChangedPayload } from "../../lib/changed-payload";

export const formOptionSources = [
  { field: "brand", endpoint: "/v1/formdata/brands", valueKey: "brand", label: "brands" },
  { field: "chipset", endpoint: "/v1/formdata/chipsets", valueKey: "chip", label: "chipsets" },
  { field: "memory_type", endpoint: "/v1/formdata/memtypes", valueKey: "memory_type", label: "memory types" },
  { field: "memory_size", endpoint: "/v1/formdata/memsizes", valueKey: "memory_size", label: "memory sizes" },
  { field: "edition", endpoint: "/v1/formdata/editions", valueKey: "edition", label: "editions" },
];

export const emptyOptions = {
  brand: [],
  chipset: [],
  memory_type: [],
  memory_size: [],
  edition: [],
};

export const sourceOptions = [
  { value: "avs", label: "AVS" },
  { value: "digibuggy", label: "DigiBuggy" },
  { value: "back2back", label: "Back-to-back" },
];

// Grouped in the order people think about a card: what it is, then what it costs.
export const specFields = [
  { name: "brand", label: "Brand", required: true, type: "autocomplete", optionsKey: "brand", placeholder: "e.g. MSI" },
  { name: "chipset", label: "Chipset", required: true, type: "autocomplete", optionsKey: "chipset", placeholder: "e.g. RTX 5060 Ti" },
  { name: "cardLineUp", label: "Card lineup", required: true, placeholder: "e.g. Ventus 2X" },
  { name: "edition", label: "Edition", required: false, type: "autocomplete", optionsKey: "edition", placeholder: "Standard" },
  { name: "memory_size", label: "Memory size", required: true, type: "autocomplete", optionsKey: "memory_size", inputMode: "numeric", placeholder: "e.g. 8", suffix: "GB" },
  { name: "memory_type", label: "Memory type", required: true, type: "autocomplete", optionsKey: "memory_type", placeholder: "e.g. GDDR7" },
];

export const priceFields = [
  { name: "mrp_price", label: "MRP", required: true, type: "number", min: 1, step: 1, placeholder: "59999", prefix: "₹" },
  { name: "sale_price", label: "Quote price", required: true, type: "number", min: 1, step: 1, placeholder: "49999", prefix: "₹" },
  { name: "cost_price", label: "Minimum price", required: false, type: "number", min: 1, step: 1, placeholder: "Optional", prefix: "₹" },
];

export const nameField = {
  name: "name",
  label: "Product name",
  required: true,
  placeholder: "Paste full name, e.g. MSI RTX 5060 Ti Ventus 2X OC 8GB GDDR7",
};

export function getInitialValues(gpu) {
  const toText = (value) => (value == null ? "" : String(value));
  return {
    brand: typeof gpu?.brand === "object" ? toText(gpu.brand?.name) : toText(gpu?.brand),
    name: toText(gpu?.name),
    mrp_price: toText(gpu?.mrp_price ?? gpu?.mrp),
    sale_price: toText(gpu?.sale_price ?? gpu?.salePrice),
    cost_price: toText(gpu?.cost_price),
    chipset: toText(gpu?.chipset ?? gpu?.chipeset),
    memory_type: toText(gpu?.memory_type ?? gpu?.memType),
    memory_size: toText(gpu?.memory_size ?? gpu?.memSize),
    cardLineUp: toText(gpu?.cardLineUp),
    edition: toText(gpu?.edition),
  };
}

// Build a GPU payload. The server applies its default source on creation.
export function buildGpuPayload(values, links, options) {
  const brand = options.brand.find(
    (option) => option.name.toLowerCase() === values.brand.trim().toLowerCase(),
  );
  const selectedValue = (field) =>
    options[field].find(
      (option) => option.toLowerCase() === values[field].trim().toLowerCase(),
    );

  const payload = {
    brand: { id: brand.id, name: brand.name },
    name: values.name.trim(),
    mrp_price: Number(values.mrp_price),
    sale_price: Number(values.sale_price),
    chipset: selectedValue("chipset"),
    memory_type: selectedValue("memory_type"),
    memory_size: Number(values.memory_size),
    cardLineUp: values.cardLineUp.trim(),
    edition: values.edition.trim() || "standard",
    // The server link middleware maps each URL to its store and schema shape.
    urls: links.map((link) => link.trim()).filter(Boolean),
  };
  const costPrice = String(values.cost_price ?? "").trim();
  if (costPrice) payload.cost_price = Number(costPrice);

  return payload;
}

export function buildGpuPatchPayload(values, links, options, originalValues, originalLinks) {
  const previousPayload = buildGpuPayload(originalValues, originalLinks, options);
  const nextPayload = buildGpuPayload(values, links, options);
  return buildChangedPayload(previousPayload, nextPayload);
}

export function getFieldOptions(field, loadedOptions) {
  const options = field.optionsKey ? (loadedOptions[field.optionsKey] ?? []) : (field.options ?? []);
  return field.name === "brand" ? options.map((brand) => brand.name) : options;
}

// "17% off MRP" style hint for the pricing section.
export function getDiscountHint(mrp, sale) {
  const m = Number(mrp);
  const s = Number(sale);
  if (!mrp || !sale || !Number.isFinite(m) || !Number.isFinite(s) || m <= 0) return null;
  if (s > m) return { tone: "error", text: "Quote price is higher than MRP." };
  const off = Math.round(((m - s) / m) * 100);
  return { tone: "muted", text: off > 0 ? `${off}% off MRP` : "Same as MRP" };
}
