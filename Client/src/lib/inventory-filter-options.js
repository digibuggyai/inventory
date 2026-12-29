export const SOURCE_FILTER_OPTIONS = [
  { value: "digibuggy", label: "DigiBuggy" },
  { value: "avs", label: "AVS" },
  { value: "back2back", label: "Back-to-back" },
  { value: "ondemand", label: "On demand" },
];

export const WEBSITE_PAGE_FILTER_OPTIONS = [
  { value: "true", label: "Page available" },
  { value: "false", label: "Page not available" },
];

export const REVIEW_FILTER_OPTIONS = [
  { value: "true", label: "Needs review" },
  { value: "false", label: "No review needed" },
];

export const STORE_FILTER_OPTIONS = [
  { value: "mdcomputers", label: "MD Computers" },
  { value: "modxcomputers", label: "Modx Computers" },
  { value: "vishalperipherals", label: "Vishal Peripherals" },
];

export function makeFilterOptions(values, formatLabel = (value) => value) {
  return [...new Set(values.map((value) => String(value ?? "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((value) => ({ value, label: formatLabel(value) }));
}
