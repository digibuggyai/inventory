const text = (value) => String(value ?? "").trim().toLowerCase();
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

export const COOLER_QUICK_FILTERS = [
  {
    key: "coolerType",
    label: "Type",
    fieldKey: "coolerType",
    getValue: (cooler) => text(cooler.coolerType),
    formatLabel: capitalize,
  },
  {
    key: "radiatorSize",
    label: "Radiator",
    fieldKey: "radiator_size",
    getValue: (cooler) => text(cooler.radiator_size),
    formatLabel: (value) => `${value} mm`,
  },
  {
    key: "variant",
    label: "Variant",
    fieldKey: "variant",
    // saved as "Black" or "black", both are the same variant
    getValue: (cooler) => text(cooler.variant),
    formatLabel: (value) => (value === "na" ? "NA" : capitalize(value)),
  },
];
