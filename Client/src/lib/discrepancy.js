// Shared labels for discrepancy reports (values match the server's discrepancyModel.js)

export const SOURCE_OPTIONS = [
  { value: "avs", label: "AVS" },
  { value: "digibuggy", label: "DigiBuggy" },
  { value: "back2back", label: "Back-to-back" },
];

export const DISCREPANCY_FIELD_LABELS = {
  sale_price: "Quote price",
  cost_price: "Minimum price",
  name: "Product name",
  urls: "Price link",
  source: "Source",
  add_url: "Add price link",
};

export const STATUS_LABELS = {
  pending: "Pending",
  resolved: "Resolved",
  rejected: "Rejected",
};

export const STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  resolved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  rejected: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
};

// category stored on a product -> readable name
export const CATEGORY_LABELS = {
  gpu: "Graphics card",
  ram: "RAM",
  storage: "Storage",
  motherboard: "Motherboard",
  processor: "Processor",
  psu: "PSU",
  cooler: "Cooler",
  cabinet: "Cabinet",
  monitor: "Monitor",
};

const priceFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

// How a reported value is shown to people
export function formatDiscrepancyValue(field, value) {
  if (value == null || value === "") return "—";
  if ((field === "sale_price" || field === "cost_price") && Number.isFinite(Number(value))) {
    return priceFormat.format(Number(value));
  }
  if (field === "source") {
    // "ondemand" can't be picked any more, but products still have it (it's the default)
    if (value === "ondemand") return "On demand";
    return SOURCE_OPTIONS.find((option) => option.value === value)?.label ?? String(value);
  }
  return String(value);
}
