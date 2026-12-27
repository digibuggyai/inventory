const text = (value) => String(value ?? "").trim().toLowerCase();
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

export const PSU_QUICK_FILTERS = [
  {
    key: "wattage",
    label: "Wattage",
    fieldKey: "wattage",
    getValue: (psu) => text(psu.wattage),
    formatLabel: (value) => `${value} W`,
  },
  {
    key: "efficiency",
    label: "Efficiency",
    fieldKey: "efficiency_rating",
    getValue: (psu) => text(psu.efficiency_rating),
    // "80 plus gold" -> "80+ Gold"
    formatLabel: (value) =>
      value.startsWith("80 plus") ? `80+ ${capitalize(value.slice(7).trim())}`.trim() : capitalize(value),
  },
  {
    key: "formFactor",
    label: "Form factor",
    fieldKey: "formFactor",
    // saved as "ATX" or "Atx"
    getValue: (psu) => text(psu.formFactor).toUpperCase(),
  },
  {
    key: "modularity",
    label: "Modularity",
    fieldKey: "modularity",
    getValue: (psu) => text(psu.modularity),
    formatLabel: capitalize,
  },
];
