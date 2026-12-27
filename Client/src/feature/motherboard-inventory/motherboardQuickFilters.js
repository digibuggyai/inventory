const text = (value) => String(value ?? "").trim().toUpperCase();

export const MOTHERBOARD_QUICK_FILTERS = [
  {
    key: "socket",
    label: "Socket",
    fieldKey: "socket.socketName",
    // "FCLGA1700" -> "LGA1700", same as on the Processor page
    getValue: (motherboard) => text(motherboard.socket?.socketName).replace(/^FC(?=LGA)/, ""),
  },
  {
    key: "ramType",
    label: "RAM type",
    fieldKey: "ramType.typeName",
    getValue: (motherboard) => text(motherboard.ramType?.typeName),
  },
];
