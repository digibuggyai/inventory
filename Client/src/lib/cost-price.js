// On-demand and back-to-back products never show cost price, even if one is saved
const HIDDEN_COST_SOURCES = ["ondemand", "back2back"];

export function hidesCostPrice(product) {
  return HIDDEN_COST_SOURCES.includes(product?.source);
}
