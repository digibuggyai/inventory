import { MONITOR_RESOLUTIONS, screenSizeNumber } from "./monitorFormConfig";

export const MONITOR_QUICK_FILTERS = [
  {
    key: "screenSize",
    label: "Screen size",
    fieldKey: "screen_size",
    getValue: (monitor) => String(screenSizeNumber(monitor.screen_size) ?? ""),
    formatLabel: (value) => `${value}"`,
  },
  {
    key: "resolution",
    label: "Resolution",
    fieldKey: "resolution",
    getValue: (monitor) => String(monitor.resolution ?? "").trim(),
    // keep "4K+" and "5K" after "2160p"
    order: MONITOR_RESOLUTIONS,
  },
];
