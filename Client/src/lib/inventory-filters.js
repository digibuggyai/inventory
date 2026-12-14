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

// The server takes one value per field, so a multi-select (several sources or brands)
// becomes one request per combination; the results are merged afterwards.
export function inventoryListUrls(endpoint, filters = {}) {
  let combinations = [{}];
  for (const [field, value] of Object.entries(cleanInventoryFilters(filters))) {
    const values = Array.isArray(value) ? [...new Set(value)] : [value];
    combinations = combinations.flatMap((combination) =>
      values.map((single) => ({ ...combination, [field]: single })),
    );
  }

  return combinations.map((combination) => inventoryListUrl(endpoint, combination));
}

const SOURCE_ORDER = new Map([
  ["digibuggy", 0],
  ["avs", 1],
  ["back2back", 2],
  ["ondemand", 3],
]);

function sortInventoryProducts(products) {
  return [...products].sort((a, b) => {
    const aSource = String(a.source ?? "").trim().toLowerCase();
    const bSource = String(b.source ?? "").trim().toLowerCase();
    const sourceDifference = (SOURCE_ORDER.get(aSource) ?? SOURCE_ORDER.size)
      - (SOURCE_ORDER.get(bSource) ?? SOURCE_ORDER.size);
    if (sourceDifference) return sourceDifference;

    return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
  });
}

export function mergeInventoryResults(productLists) {
  const productsById = new Map();
  for (const product of productLists.flat()) productsById.set(product._id, product);

  return sortInventoryProducts([...productsById.values()]);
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
  return sortInventoryProducts([...withoutProduct, product]);
}

export function replaceInventoryProduct(products, product, filters = {}) {
  const index = products.findIndex((item) => item._id === product._id);
  if (!matchesInventoryFilters(product, filters)) {
    return products.filter((item) => item._id !== product._id);
  }
  if (index < 0) return sortInventoryProducts([...products, product]);

  return sortInventoryProducts(
    products.map((item, itemIndex) => itemIndex === index ? product : item),
  );
}
