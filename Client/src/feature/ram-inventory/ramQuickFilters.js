const text = (value) => String(value ?? "").trim();

export const RAM_QUICK_FILTERS = [
  {
    key: "ramType",
    label: "Type",
    fieldKey: "ramType.typeName",
    getValue: (ram) => text(ram.ramType?.typeName).toUpperCase(),
  },
  {
    key: "capacity",
    label: "Capacity",
    fieldKey: "capacity",
    getValue: (ram) => text(ram.capacity),
    formatLabel: (value) => `${value} GB`,
  },
  {
    key: "speed",
    label: "Speed",
    fieldKey: "speed",
    getValue: (ram) => text(ram.speed),
    formatLabel: (value) => `${value} MHz`,
  },
];
