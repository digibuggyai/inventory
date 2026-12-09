export function cleanInventoryFilters(filters = {}) {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : value !== "" && value != null,
    ),
  );
}

export function inventoryListUrl(endpoint, filters = {}) {
  // High limit so filters and their dropdown options see every product, not just the newest 100
  const params = new URLSearchParams({ isactive: "true", limit: "1000" });
  for (const [field, value] of Object.entries(cleanInventoryFilters(filters))) {
    params.set(field, String(value));
  }
  return `${endpoint}?${params.toString()}`;
}

export function inventoryListUrls(endpoint, filters = {}) {
  const cleanFilters = cleanInventoryFilters(filters);
  const sources = Array.isArray(cleanFilters.source)
    ? [...new Set(cleanFilters.source)]
    : null;

  if (!sources || sources.length <= 1) {
    return [
      inventoryListUrl(
        endpoint,
        sources?.length === 1
          ? { ...cleanFilters, source: sources[0] }
          : cleanFilters,
      ),
    ];
  }

  return sources.map((source) =>
    inventoryListUrl(endpoint, { ...cleanFilters, source }),
  );
}

export function mergeInventoryResults(productLists) {
  const productsById = new Map();
  for (const product of productLists.flat()) productsById.set(product._id, product);

  return [...productsById.values()].sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
  );
}

function valuesAtPath(record, path) {
  return path.split(".").reduce(
    (values, key) => values.flatMap((value) => {
      const next = value?.[key];
      return Array.isArray(next) ? next : next == null ? [] : [next];
    }),
    [record],
  );
}

export function matchesInventoryFilters(product, filters = {}) {
  if (product.isactive !== true) return false;

  return Object.entries(cleanInventoryFilters(filters)).every(([field, expected]) => {
    const expectedValues = Array.isArray(expected) ? expected : [expected];
    return valuesAtPath(product, field).some((actual) =>
      expectedValues.some(
        (expectedValue) =>
          String(actual).trim().toLowerCase() === String(expectedValue).trim().toLowerCase(),
      ),
    );
  });
}

export function upsertInventoryProduct(products, product, filters = {}) {
  const withoutProduct = products.filter((item) => item._id !== product._id);
  if (!matchesInventoryFilters(product, filters)) return withoutProduct;
  return [product, ...withoutProduct];
}

export function replaceInventoryProduct(products, product, filters = {}) {
  const index = products.findIndex((item) => item._id === product._id);
  if (!matchesInventoryFilters(product, filters)) {
    return products.filter((item) => item._id !== product._id);
  }
  if (index < 0) return [product, ...products];

  return products.map((item, itemIndex) => itemIndex === index ? product : item);
}
