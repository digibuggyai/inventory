const text = (value) => String(value ?? "").trim().toLowerCase();

export const GPU_QUICK_FILTERS = [
  {
    key: "chipset",
    label: "Chipset",
    fieldKey: "chipset",
    getValue: (gpu) => text(gpu.chipset),
    // "radeon rx 9060 xt" -> "RX 9060 XT"
    formatLabel: (value) => value.replace(/^radeon\s+/, "").toUpperCase(),
  },
  {
    key: "memorySize",
    label: "Memory",
    fieldKey: "memory_size",
    getValue: (gpu) => text(gpu.memory_size),
    formatLabel: (value) => `${value} GB`,
  },
  {
    key: "memoryType",
    label: "Memory type",
    fieldKey: "memory_type",
    getValue: (gpu) => text(gpu.memory_type),
    formatLabel: (value) => value.toUpperCase(),
  },
];
