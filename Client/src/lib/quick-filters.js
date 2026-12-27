// Quick filters work on the products already loaded in the page, so a click never calls the API.
// A group looks like: { key: "socket", label: "Socket", getValue: (product) => "AM5" }
// getValue can also return a list when one product fits many options, like ["240", "360"]
// "selected" looks like: { socket: ["AM4", "AM5"], cores: ["6"] }

function getValues(group, product) {
  return [group.getValue(product)].flat();
}

// same group = either one, different groups = all of them
export function matchesQuickFilters(product, groups, selected, ignoredKey) {
  return groups.every((group) => {
    const values = selected[group.key] ?? [];
    if (group.key === ignoredKey || values.length === 0) return true;
    return getValues(group, product).some((value) => values.includes(value));
  });
}

// allProducts decides which options exist, products (after search etc.) decides the counts
export function getQuickFilterGroups(groups, allProducts, products, selected) {
  return groups.map((group) => {
    const values = [...new Set(allProducts.flatMap((product) => getValues(group, product)).filter(Boolean))].sort((a, b) =>
      // group.order is optional, for values that don't sort well by number
      (group.order ? group.order.indexOf(a) - group.order.indexOf(b) : 0) ||
      a.localeCompare(b, undefined, { numeric: true }),
    );
    // count what the option would show together with the other groups
    const matching = products.filter((product) =>
      matchesQuickFilters(product, groups, selected, group.key),
    );
    return {
      key: group.key,
      label: group.label,
      fieldKey: group.fieldKey,
      options: values.map((value) => ({
        value,
        label: group.formatLabel ? group.formatLabel(value) : value,
        count: matching.filter((product) => getValues(group, product).includes(value)).length,
      })),
    };
  });
}

export function toggleQuickFilter(selected, key, value) {
  const values = selected[key] ?? [];
  return {
    ...selected,
    [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
  };
}
