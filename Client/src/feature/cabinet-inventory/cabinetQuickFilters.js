export const CABINET_QUICK_FILTERS = [
  {
    key: "radiatorSupport",
    label: "Radiator support",
    fieldKey: "radiator_support",
    // one cabinet can fit many sizes, so this is a list
    getValue: (cabinet) => (cabinet.radiator_support ?? []).map(String),
    formatLabel: (value) => `${value} mm`,
  },
];
