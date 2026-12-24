import { makeFilterOptions } from "../../lib/inventory-filter-options";
import { screenSizeNumber } from "./monitorFormConfig";

function brandName(brand) {
  return typeof brand === "object" ? brand?.name : brand;
}

function formatBrand(value) {
  return value.length <= 3
    ? value.toUpperCase()
    : value.replace(/\b\w/g, (character) => character.toUpperCase());
}

export function getMonitorFilterOptions(monitors) {
  return {
    brand: makeFilterOptions(monitors.map((item) => brandName(item.brand)), formatBrand),
    screenSize: makeFilterOptions(monitors.map((item) => item.screen_size), (value) => `${screenSizeNumber(value)}"`),
    resolution: makeFilterOptions(monitors.map((item) => item.resolution)),
  };
}
