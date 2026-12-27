// "FCLGA1700" -> "LGA1700"
function getSocket(processor) {
  return String(processor.socket?.socketName ?? "").trim().toUpperCase().replace(/^FC(?=LGA)/, "");
}

// "Intel Core i5-14600K" -> "Core i5", "Intel Core Ultra 7 265K" -> "Ultra 7", "AMD Ryzen 5 5600" -> "Ryzen 5"
function getSeries(processor) {
  const [, family, tier] = String(processor.name ?? "").match(/\b(ryzen|ultra|core i)\s*(\d)\b/i) ?? [];
  if (!family) return "";
  if (family.toLowerCase() === "ryzen") return `Ryzen ${tier}`;
  if (family.toLowerCase() === "ultra") return `Ultra ${tier}`;
  return `Core i${tier}`;
}

function getCores(processor) {
  const cores = Number.parseInt(processor.core_count, 10);
  if (!cores) return "";
  if (cores < 10) return String(cores);
  if (cores < 16) return "10–14";
  if (cores < 24) return "16–20";
  return "24+";
}

export const PROCESSOR_QUICK_FILTERS = [
  { key: "socket", label: "Socket", fieldKey: "socket.socketName", getValue: getSocket },
  { key: "series", label: "Series", getValue: getSeries },
  { key: "cores", label: "Cores", getValue: getCores, formatLabel: (value) => `${value} cores` },
];
