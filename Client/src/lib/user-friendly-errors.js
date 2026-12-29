// Turns API and client errors into messages and, where possible, maps them to
// the form field that needs attention.

export const USER_ERROR_CODES = {
  invalidOption: "INVALID_OPTION",
  salePriceExceedsMrp: "SALE_PRICE_EXCEEDS_MRP",
  formOptionsUnavailable: "FORM_OPTIONS_UNAVAILABLE",
  unsupportedPriceSource: "UNSUPPORTED_PRICE_SOURCE",
  duplicatePriceSource: "DUPLICATE_PRICE_SOURCE",
};

// Form field names -> labels used in messages.
export const FIELD_LABELS = {
  name: "Product name",
  brand: "Brand",
  type: "Device type",
  ramType: "RAM type",
  "ramType.type_id": "RAM type",
  capacity: "Capacity",
  speed: "Speed",
  ramSeries: "RAM series",
  chipset: "Chipset",
  cardLineUp: "Card lineup",
  edition: "Edition",
  cpu: "CPU",
  core_count: "Cores",
  thread_count: "Threads",
  single_core_score: "Single-core score",
  multi_core_score: "Multi-core score",
  memory_size: "Memory size",
  memory_type: "Memory type",
  screen_size: "Screen size",
  resolution: "Resolution",
  mrp_price: "MRP",
  sale_price: "Quote price",
  cost_price: "Minimum price",
  links: "Price links",
};

// The specs that together make a GPU unique (server builds unique_id from them).
const UNIQUE_SPEC_FIELDS = [
  "brand",
  "chipset",
  "memory_size",
  "memory_type",
  "cardLineUp",
  "edition",
];

const asRecord = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

function getErrorDetails(error) {
  const data = asRecord(error?.response?.data);
  const serverError = asRecord(data.error);
  const message = [
    typeof data.error === "string" ? data.error : "",
    serverError.message,
    data.message,
    data.detail,
    // plain-text replies, e.g. the server's rate limiter
    typeof error?.response?.data === "string" ? error.response.data : "",
    error?.message,
    typeof error === "string" ? error : "",
  ].find((value) => typeof value === "string" && value.length > 0) ?? "";

  return {
    code: error?.code ?? serverError.code ?? data.code,
    name: serverError.name ?? data.name ?? error?.name,
    status: error?.response?.status ?? error?.status,
    hasResponse: Boolean(error?.response),
    hasRequest: Boolean(error?.request),
    url: error?.config?.url ?? "",
    message,
    validationErrors:
      serverError.errors ?? data.errors ?? data.validationErrors ?? null,
    keyValue: serverError.keyValue ?? data.keyValue ?? null,
    path: serverError.path ?? data.path ?? error?.path ?? null,
    fields: error?.fields ?? [],
    field: error?.field ?? "",
  };
}

// "Missing required Processor fields: cpu, core_count" -> ["cpu", "core_count"]
const getMissingProcessorFields = (message) =>
  /missing required processor fields:\s*(.+)/i.exec(message)?.[1]
    .split(",").map((field) => field.trim()).filter(Boolean) ?? [];

const formatList = (items) =>
  !items?.length
    ? "the submitted details"
    : items.length === 1
      ? items[0]
      : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

// Messages for errors that are not tied to one form field.
const errorRules = [
  // Client-side codes
  {
    matches: ({ code }) => code === USER_ERROR_CODES.invalidOption,
    message: ({ field }) =>
      `Choose a ${(field ?? "value").toLowerCase()} from the suggestions.`,
  },
  {
    matches: ({ code }) => code === USER_ERROR_CODES.salePriceExceedsMrp,
    message:
      "Quote price can't be higher than the MRP. Lower the quote price or raise the MRP.",
  },
  {
    matches: ({ code }) => code === USER_ERROR_CODES.formOptionsUnavailable,
    message: ({ fields }) =>
      `Couldn't load ${formatList(fields)} from the server. Check the backend is running, then press Retry.`,
  },
  {
    matches: ({ code, message }) =>
      code === USER_ERROR_CODES.unsupportedPriceSource ||
      /please provide either .* link/i.test(message),
    message:
      "Price links must be MD, Modx, Vishal, Amazon or Computech product links. Fix or clear the highlighted link.",
  },
  {
    matches: ({ code }) => code === USER_ERROR_CODES.duplicatePriceSource,
    message: "Add only one link per store.",
  },

  // DigiBuggy (the admin site products are synced to)
  {
    matches: ({ message }) =>
      /failed to save locally\. needs manual sync/i.test(message),
    message:
      "Saved on DigiBuggy but NOT in this app. Don't retry (it would create a duplicate on DigiBuggy). Ask an admin to sync this product manually.",
  },
  {
    matches: ({ message }) =>
      /login failed to digibuggy|csrf token not found/i.test(message),
    message:
      "Couldn't log in to DigiBuggy. Check the store credentials in the server environment, then restart the server.",
  },
  {
    matches: ({ message }) => /product not found on the digibuggy site/i.test(message),
    message:
      "This product doesn't exist on DigiBuggy (no match for its unique ID), so nothing was changed. Check it exists there with the same specs.",
  },
  {
    matches: ({ message }) => getMissingProcessorFields(message).length > 0,
    message: ({ message }) =>
      `Nothing was saved. DigiBuggy also needs ${formatList(getMissingProcessorFields(message).map(getFieldLabel))} for this processor. Open Edit, fill in what's missing, then save again.`,
  },
  {
    matches: ({ message }) => /unknown field: /i.test(message),
    message: ({ message }) =>
      `DigiBuggy's edit form has no field “${message.replace(/.*unknown field:\s*/i, "")}”. The DigiBuggy form may have changed; nothing was saved.`,
  },
  {
    matches: ({ message }) =>
      /digibuggy request failed|digibuggy \w+ form not found|did not loaded at the digibuggy|update failed at digibuggy|no .* product created at the digibuggy/i.test(
        message,
      ),
    message:
      "DigiBuggy couldn't complete this change. Nothing was saved in this app. Check DigiBuggy is available, then try again.",
  },

  // Price scraping
  {
    matches: ({ message }) => /no url present|no link provided/i.test(message),
    message:
      "This product has no saved store link. Open Edit and add a store link under Price links.",
  },
  {
    matches: ({ message }) => /out of stock or no valid links found/i.test(message),
    message:
      "Price wasn't updated. The product may be out of stock, or its saved links may be invalid. Check stock and the links, then retry.",
  },
  {
    matches: ({ message }) => /could not read the price from/i.test(message),
    message: ({ message }) => {
      const site = /from (\w+)/i.exec(message)?.[1] ?? "the store";
      return `Couldn't read a price from ${site}: the page layout may have changed or the link points to the wrong page. Open the link to check it.`;
    },
  },
  {
    // scraper: "vishalperipherals.com is rate-limiting us (HTTP 429); try again in 60s"
    matches: ({ message }) =>
      /is rate-limiting us|request to .* returned http 429/i.test(message),
    message: ({ message }) => {
      const store = /^(\S+) is rate-limiting us/i.exec(message)?.[1] ?? "The store";
      const seconds = /try again in (\d+)s/i.exec(message)?.[1];
      return `${store} is getting too many requests from our server. ` +
        (seconds
          ? `Wait about ${seconds} second${seconds === "1" ? "" : "s"}, then update again.`
          : "Wait a few minutes, then update again.");
    },
  },
  {
    // our own server's limit (express-rate-limit)
    matches: ({ message }) => /too many request from this ip/i.test(message),
    message: "Too many requests to the inventory server. Wait a while (up to an hour), then try again.",
  },
  {
    matches: ({ message }) => /request to .* returned http 40[34]/i.test(message),
    message: "The store blocked the request or the product page no longer exists. Open the saved link to check it.",
  },
  {
    matches: ({ message }) => /request to .* failed:/i.test(message),
    message: "Couldn't reach the store's website (timeout or network error). Try again in a moment.",
  },
  {
    matches: ({ message }) => /no scraper available for site/i.test(message),
    message: "That store isn't supported for price updates. Use an MD, Modx, Vishal, Amazon or Computech link.",
  },

  // Database
  {
    matches: ({ code, message }) =>
      code === 11000 || /e11000|duplicate key|duplicate\s*\{/i.test(message),
    message:
      "A product with the same identifier already exists. Change its key details, or edit the existing product instead.",
  },
  {
    matches: ({ message }) => /no product found|no gpu found/i.test(message),
    message: "This product no longer exists (it may have been deleted). Refresh the inventory.",
  },
  {
    matches: ({ status, message }) =>
      status === 404 && /can't find .* on the server/i.test(message),
    message:
      "The app called an API route the server doesn't have. Make sure the backend is up to date and restarted.",
  },

  // Source changes need the product's website page (stockCheckMiddleware)
  {
    matches: ({ message }) => /create individual product page first/i.test(message),
    message: "This product has no website page yet. Create its page first, then change the source.",
  },

  // Discrepancy reports
  {
    matches: ({ message }) => /report has already been reviewed|no pending discrepancy/i.test(message),
    message: "This report was already reviewed or no longer exists. Refresh your reports to see its latest status.",
  },
];

function messageForDetails(details) {
  const rule = errorRules.find((r) => r.matches(details));
  if (rule) {
    return typeof rule.message === "function"
      ? rule.message(details)
      : rule.message;
  }

  // Field problems reported by the server: summarize them with the field names
  const { fieldErrors } = mapServerFieldErrors(details);
  const fieldNames = Object.keys(fieldErrors);
  if (fieldNames.length) {
    return `Correct ${formatList(fieldNames.map(getFieldLabel))}, then try again.`;
  }

  if (details.code === "ECONNABORTED" || details.code === "ETIMEDOUT") {
    return "The server took too long to answer. Try again.";
  }
  if (!details.hasResponse && (details.hasRequest || details.code === "ERR_NETWORK")) {
    return "Can't reach the server. Check your connection and make sure the backend is running, then try again.";
  }
  if (details.status === 502 && /proxy|ECONNREFUSED/i.test(details.message)) {
    return "Can't reach the server. Make sure the backend is running (port 8089), then try again.";
  }
  if (details.status === 401) return "Your session may have expired. Sign in again and retry.";
  if (details.status === 403) return "You don't have permission to make this change.";
  if (details.status === 404) {
    return "The requested product or API route wasn't found. Refresh the inventory and try again.";
  }
  if (details.status === 429) return "Too many requests. Wait a moment and try again.";

  if (details.status >= 500) {
    return "The server couldn't complete this request. Try again in a moment; if it continues, contact an admin.";
  }
  if (details.status === 409) {
    return "This change conflicts with the current product data. Refresh the inventory and try again.";
  }
  if (details.status === 400 || details.status === 422) {
    return "Some submitted details were rejected. Review the highlighted fields and try again.";
  }
  if (details.hasResponse) {
    return "The server rejected this request. Check the product details and try again.";
  }

  return "Something went wrong. Please try again. If it continues, contact an admin.";
}

export function getUserFriendlyError(error) {
  return messageForDetails(getErrorDetails(error));
}

// ----- Mapping server errors onto form fields -----

// Mongoose paths -> form fields
const pathToField = (path = "") => {
  if (path.startsWith("brand")) return "brand";
  if (path.startsWith("ramType")) return "ramType";
  const urlPath = /^urls\.(\d+)(?:\.|$)/.exec(path);
  if (urlPath) return `link_${urlPath[1]}`;
  if (path.startsWith("urls")) return "links";
  return FIELD_LABELS[path] ? path : null;
};

function getFieldLabel(field) {
  if (FIELD_LABELS[field]) return FIELD_LABELS[field];
  const linkIndex = /^link_(\d+)$/.exec(field);
  return linkIndex ? `Link ${Number(linkIndex[1]) + 1}` : field;
}

function messageForValidationError(field, err) {
  const label = getFieldLabel(field);
  const message = typeof err === "string" ? err : err?.message ?? "";
  const minimum = err?.properties?.min ?? err?.min;

  if (/sale price/i.test(message)) {
    return "Quote price can't be higher than the MRP.";
  }

  switch (err?.kind) {
    case "required":
      return `${label} is required.`;
    case "min":
      return field.endsWith("price")
        ? `${label} must be at least ₹${minimum ?? 1}.`
        : `${label} is too small.`;
    case "enum":
      return `Choose a valid ${label.toLowerCase()}.`;
    case "Number":
    case "ObjectId":
      return `${label} must be a number.`;
    default:
      return message ? `${label}: ${message}` : `Check ${label.toLowerCase()}.`;
  }
}

function messageForProductionValidation(field, detail) {
  const label = getFieldLabel(field);
  if (/required/i.test(detail)) return `${label} is required.`;
  if (/sale price/i.test(detail)) return "Quote price can't be higher than the MRP.";

  const minimum = /minimum(?: allowed)? value\s*\(([^)]+)\)/i.exec(detail)?.[1];
  if (minimum && field.endsWith("price")) {
    return `${label} must be at least ₹${minimum}.`;
  }
  if (/enum/i.test(detail)) return `Choose a valid ${label.toLowerCase()}.`;
  return `Check ${label.toLowerCase()}.`;
}

// Server "X not in the list" checks (formValidatorMiddleware)
const LIST_CHECKS = [
  {
    pattern: /ram type not in the list/i,
    field: "ramType",
    message: "This RAM type isn't allowed. Pick one from the list.",
  },
  {
    pattern: /brand not in the list/i,
    field: "brand",
    message: "This brand isn't in the brand list. Pick one from the suggestions.",
  },
  {
    pattern: /chipset not in the list/i,
    field: "chipset",
    message: "This chipset isn't in the chipset list. Pick one from the suggestions.",
  },
  {
    pattern: /memory size not in the list/i,
    field: "memory_size",
    message: "This memory size isn't allowed. Pick one from the suggestions.",
  },
  {
    pattern: /memory type not in the list/i,
    field: "memory_type",
    message: "This memory type isn't allowed. Pick one from the suggestions.",
  },
  {
    pattern: /edition not in the list/i,
    field: "edition",
    message: "This edition isn't in the list. Pick one, or leave it empty for Standard.",
  },
];

function mapServerFieldErrors(details) {
  const fieldErrors = {};
  const { message, validationErrors, keyValue, path, code } = details;

  for (const check of LIST_CHECKS) {
    if (check.pattern.test(message)) {
      fieldErrors[check.field] = check.message;
    }
  }

  for (const field of getMissingProcessorFields(message)) {
    if (FIELD_LABELS[field]) fieldErrors[field] = `Fill in ${getFieldLabel(field)}.`;
  }

  if (/please provide either .* link|urls must be a list/i.test(message)) {
    fieldErrors.links = "Only MD, Modx, Vishal, Amazon or Computech product links are supported.";
  }

  // Mongoose ValidationError with per-path details (development mode)
  if (validationErrors && typeof validationErrors === "object") {
    for (const [errPath, err] of Object.entries(validationErrors)) {
      const field = pathToField(errPath);
      if (field && !fieldErrors[field]) {
        fieldErrors[field] = messageForValidationError(field, err);
      }
    }
  } else if (/validation failed|invalid input data/i.test(message)) {
    // Production mode: only the text is sent ("Path `mrp_price` ... is less than minimum ...")
    const pathDetails = message.matchAll(
      /Path `([^`]+)`([\s\S]*?)(?=Path `[^`]+`|$)/g,
    );
    for (const [, path, detail] of pathDetails) {
      const field = pathToField(path);
      if (field && !fieldErrors[field]) {
        fieldErrors[field] = messageForProductionValidation(field, detail);
      }
    }
    if (/sale price/i.test(message)) {
      fieldErrors.sale_price = "Quote price can't be higher than the MRP.";
    }
    const requiredMessages = [
      ["type", /device type can't be empty/i],
      ["ramType", /ram type.*required/i],
      ["capacity", /capacity field can't be empty/i],
      ["speed", /speed field can't be empty/i],
      ["ramSeries", /ram series field can't be empty/i],
      ["chipset", /chipset field can't be empty/i],
      ["memory_type", /memory type field can't be empty/i],
      ["memory_size", /memory size field can't be empty/i],
      ["cardLineUp", /card line\s*up field can't be empty/i],
      ["edition", /edition field can't be empty/i],
      ["screen_size", /screen_size field can't be empty/i],
      ["resolution", /resolution field can't be empty/i],
    ];
    for (const [field, pattern] of requiredMessages) {
      if (pattern.test(message)) {
        fieldErrors[field] = `${getFieldLabel(field)} is required.`;
      }
    }
  }

  // Bad number etc.
  const invalidFieldPath = /invalid ([\w.]+):/i.exec(message)?.[1];
  const castField = pathToField(path ?? invalidFieldPath ?? "");
  if (
    (details.name === "CastError" || /cast to .* failed|invalid [\w.]+:/i.test(message)) &&
    castField
  ) {
    fieldErrors[castField] = `${getFieldLabel(castField)} must be a valid number.`;
  }

// Duplicate GPU identifiers point at the specs that make them unique.
  if (code === 11000 || /e11000|duplicate key|duplicate\s*\{/i.test(message)) {
    if (keyValue?.unique_id || /unique_id/i.test(message)) {
      for (const field of UNIQUE_SPEC_FIELDS) {
        fieldErrors[field] = "Same as an existing GPU.";
      }
    }
  }

  return { fieldErrors };
}

// For forms: { message, fieldErrors: { brand: "...", sale_price: "..." } }
export function getFormErrors(error) {
  const details = getErrorDetails(error);
  const { fieldErrors } = mapServerFieldErrors(details);
  return { message: messageForDetails(details), fieldErrors };
}
