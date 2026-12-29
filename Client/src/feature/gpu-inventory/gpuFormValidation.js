// Checks the whole GPU form at once and returns one message per problem field,
// so the user sees everything to fix (not one error at a time).
import { FIELD_LABELS } from "../../lib/user-friendly-errors";
import { getFieldOptions, specFields } from "./gpuFormConfig";
import { detectPriceSource } from "./priceSources";

// Order used to decide which field to focus first.
export const FIELD_ORDER = [
  "name",
  "brand",
  "chipset",
  "cardLineUp",
  "edition",
  "memory_size",
  "memory_type",
  "mrp_price",
  "sale_price",
  "cost_price",
  "link_0",
  "link_1",
  "links",
];

export function fieldLabel(field) {
  if (field.startsWith("link_")) {
    return `Link ${Number(field.slice(5)) + 1}`;
  }
  return FIELD_LABELS[field] ?? field;
}

// DOM id of each field's input, for focusing it.
export function fieldElementId(field, idPrefix) {
  if (field.startsWith("link_")) {
    return `${idPrefix}-link-${field.slice(5)}`;
  }
  if (field === "links") return `${idPrefix}-link-0`;
  return `gpu-${field}`;
}

function distance(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = dp[j];
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + substitutionCost);
      prev = tmp;
    }
  }
  return dp[b.length];
}

// Closest option to what was typed, or null if nothing is reasonably close.
function closestOption(typed, options) {
  const t = typed.toLowerCase().replace(/\s+/g, "");
  let best = null;

  for (const option of options) {
    const o = String(option).toLowerCase().replace(/\s+/g, "");
    const d = o.startsWith(t) || t.startsWith(o) ? 0 : distance(t, o);
    const maxDistance = Math.max(1, Math.floor(o.length / 3));

    if (d <= maxDistance && (!best || d < best.d)) {
      best = { option, d };
    }
  }

  return best?.option ?? null;
}

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

function validatePriceFields(values, errors) {
  for (const field of ["mrp_price", "sale_price", "cost_price"]) {
    const raw = String(values[field] ?? "").trim();
    const label = FIELD_LABELS[field];
    if (!raw) {
      if (field !== "cost_price") {
        errors[field] = `Enter the ${field === "mrp_price" ? "MRP" : "quote price"}.`;
      }
    } else if (!Number.isFinite(Number(raw))) {
      errors[field] = `${label} must be a number.`;
    } else if (Number(raw) <= 0) {
      errors[field] = `${label} must be greater than ₹0.`;
    }
  }

  if (
    !errors.mrp_price &&
    !errors.sale_price &&
    Number(values.sale_price) > Number(values.mrp_price)
  ) {
    errors.sale_price = `Quote price (${rupees(values.sale_price)}) is higher than the MRP (${rupees(values.mrp_price)}).`;
  }
}

export function validateGpuForm(values, links, options) {
  const errors = {};

  if (!values.name.trim()) {
    errors.name = "Enter the product name.";
  }

  for (const field of specFields) {
    const typed = String(values[field.name] ?? "").trim();
    const label = field.label.toLowerCase();

    if (!typed) {
      if (field.required) {
        errors[field.name] = `Enter the ${label}.`;
      }
      continue;
    }
    if (field.type !== "autocomplete") continue;

    const choices = getFieldOptions(field, options);
    if (choices.some((choice) => String(choice).toLowerCase() === typed.toLowerCase())) {
      continue;
    }

    const suggestion = closestOption(typed, choices);
    errors[field.name] = suggestion
      ? `“${typed}” isn't a known ${label}. Did you mean ${suggestion}?`
      : `“${typed}” isn't a known ${label}. Pick one from the suggestions.`;
  }

  validatePriceFields(values, errors);

  const seen = new Map();
  links.forEach((link, index) => {
    if (!link.trim()) return;
    const source = detectPriceSource(link);
    if (!source) {
      errors[`link_${index}`] =
        "Not an MD, Modx, Vishal, Amazon or Computech product link. Fix it or clear it.";
    } else if (seen.has(source.siteName)) {
      errors[`link_${index}`] =
        `Link ${seen.get(source.siteName) + 1} is already the ${source.label} link. ` +
        "Use one link per store.";
    } else {
      seen.set(source.siteName, index);
    }
  });

  return errors;
}
