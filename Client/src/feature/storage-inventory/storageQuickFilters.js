const text = (value) => String(value ?? "").trim().toLowerCase();
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

// capacity is saved as "1TB" or "1 TB", so compare it in GB: both become "1000"
function getCapacity(storage) {
  const [, size, unit] = text(storage.capacity).match(/^([\d.]+)\s*(gb|tb)$/) ?? [];
  if (!size) return text(storage.capacity);
  return String(unit === "tb" ? Number(size) * 1000 : Number(size));
}

function formatCapacity(value) {
  const size = Number(value);
  if (!size) return value.toUpperCase();
  return size >= 1000 ? `${size / 1000} TB` : `${size} GB`;
}

// "2.5" and "2.5-inch" are the same, so are "m.2" and "m.2 2280"
function getFormFactor(storage) {
  const formFactor = text(storage.formFactor);
  if (formFactor.startsWith("m.2")) return "M.2";
  const [, inches] = formFactor.match(/^(\d\.\d)/) ?? [];
  return inches ? `${inches} inch` : capitalize(formFactor);
}

export const STORAGE_QUICK_FILTERS = [
  {
    key: "storageType",
    label: "Type",
    fieldKey: "storage_type",
    getValue: (storage) => text(storage.storage_type).toUpperCase(),
  },
  {
    key: "capacity",
    label: "Capacity",
    fieldKey: "capacity",
    getValue: getCapacity,
    formatLabel: formatCapacity,
  },
  {
    key: "placement",
    label: "Placement",
    fieldKey: "placement",
    getValue: (storage) => capitalize(text(storage.placement)),
  },
  { key: "formFactor", label: "Form factor", fieldKey: "formFactor", getValue: getFormFactor },
];
