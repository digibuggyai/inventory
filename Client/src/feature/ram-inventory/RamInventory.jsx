import { useEffect, useMemo, useState } from "react";
import {
  createPaginatedRowModel,
  createSortedRowModel,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import Fuse from "fuse.js";
import { LoaderCircle, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { InventoryFilterPanel } from "@/components/inventory/InventoryFilterPanel";
import { getQuickFilterGroups, matchesQuickFilters, toggleQuickFilter } from "@/lib/quick-filters";
import { GpuTable } from "../gpu-inventory/GpuTable";
import { createRamColumns } from "./ramColumns";
import { getRamFilterOptions } from "./ramFilterOptions";
import { RAM_QUICK_FILTERS } from "./ramQuickFilters";
import {
  REVIEW_FILTER_OPTIONS,
  STORE_FILTER_OPTIONS,
  WEBSITE_PAGE_FILTER_OPTIONS,
} from "../../lib/inventory-filter-options";

const emptyProducts = [];
const emptyResponse = { length: 0, rams: emptyProducts };

function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(\d+)\s+gb\b/g, "$1gb")
    .replace(/\b(\d+)\s+mhz\b/g, "$1mhz")
    .replace(/\bddr\s+(\d+)\b/g, "ddr$1")
    .trim();
}

function tokenize(value) {
  return normalizeSearchText(value).split(/\s+/).filter(Boolean);
}

function createSearchRecord(ram) {
  const brand = typeof ram.brand === "object" ? ram.brand?.name : ram.brand;
  const capacity = ram.capacity == null ? "" : String(ram.capacity);
  const speed = ram.speed == null ? "" : String(ram.speed);
  const tokens = new Set([
    ...tokenize(ram.name),
    ...tokenize(brand),
    ...tokenize(ram.ramType?.typeName),
    ...tokenize(ram.ramSeries),
    ...tokenize(ram.type === "nuc" ? "NUC" : "Pre-built"),
    ...tokenize(capacity),
    ...tokenize(`${capacity}GB`),
    ...tokenize(speed),
    ...tokenize(`${speed}MHz`),
    "ram",
    "memory",
  ]);
  return { ram, tokens, searchText: [...tokens].join(" ") };
}

function isExactSearchToken(token) {
  return /\d/.test(token) || token.length <= 2;
}

const tableFeaturesConfig = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
  },
});

export function RamInventory({
  response = emptyResponse,
  filterOptionProducts = emptyProducts,
  appliedFilters = {},
  isLoading = false,
  error = "",
  priceUpdateStatuses = {},
  onRetry,
  onUpdate,
  onUpdateSource,
  onDelete,
  onCreateWebsitePage,
  onApplyFilters,
  needReviewCount = 0,
  onShowReviews,
  canManage = false,
  actions,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [quickFilters, setQuickFilters] = useState({});
  const [sorting, setSorting] = useState([]);
  const [columnVisibility, setColumnVisibility] = useState({});
  const products = response.rams ?? emptyProducts;
  const activeProducts = useMemo(
    () => products.filter((ram) => ram.isactive === true),
    [products],
  );
  const filterOptions = useMemo(
    () => getRamFilterOptions(filterOptionProducts.length ? filterOptionProducts : activeProducts),
    [filterOptionProducts, activeProducts],
  );
  const brandFilterOptions = filterOptions.brand;
  const filterGroups = useMemo(() => [
    {
      title: "Memory details",
      fields: [
        { key: "brand.name", label: "Brand", options: brandFilterOptions },
        { key: "type", label: "Device type", options: filterOptions.deviceType },
        { key: "ramType.typeName", label: "RAM type", options: filterOptions.ramType },
        { key: "capacity", label: "Capacity", options: filterOptions.capacity },
        { key: "speed", label: "Speed", options: filterOptions.speed },
        { key: "ramSeries", label: "RAM series", options: filterOptions.ramSeries },
      ],
    },
    {
      title: "Inventory status",
      fields: [
        { key: "isWebsitePage", label: "Website page", emptyLabel: "Select page", options: WEBSITE_PAGE_FILTER_OPTIONS },
        { key: "needReview", label: "Review status", options: REVIEW_FILTER_OPTIONS },
        { key: "urls.siteName", label: "Store link", options: STORE_FILTER_OPTIONS },
      ],
    },
  ], [filterOptions, brandFilterOptions]);
  const searchIndex = useMemo(() => {
    const records = activeProducts.map(createSearchRecord);
    return {
      records,
      fuse: new Fuse(records, {
        keys: ["searchText"],
        useTokenSearch: true,
        tokenMatch: "all",
        threshold: 0.35,
      }),
    };
  }, [activeProducts]);
  const queryTokens = useMemo(() => tokenize(searchTerm), [searchTerm]);
  const query = queryTokens.join(" ");
  const searchedProducts = useMemo(() => {
    const matchingRecords = query
      ? searchIndex.fuse.search(query).map(({ item }) => item)
          .filter((record) =>
            queryTokens.every(
              (token) => !isExactSearchToken(token) || record.tokens.has(token),
            ),
          )
      : searchIndex.records;
    return matchingRecords
      .map(({ ram }) => ram);
  }, [query, queryTokens, searchIndex]);
  const filteredProducts = useMemo(
    () => searchedProducts.filter((ram) => matchesQuickFilters(ram, RAM_QUICK_FILTERS, quickFilters)),
    [searchedProducts, quickFilters],
  );
  const quickFilterGroups = useMemo(
    () => getQuickFilterGroups(
      RAM_QUICK_FILTERS,
      filterOptionProducts.length ? filterOptionProducts : activeProducts,
      searchedProducts,
      quickFilters,
    ),
    [filterOptionProducts, activeProducts, searchedProducts, quickFilters],
  );

  const columns = useMemo(
    () =>
      createRamColumns({
        onUpdate,
        onUpdateSource,
        onDelete,
        onCreateWebsitePage,
        priceUpdateStatuses,
        canManage,
      }),
    [onUpdate, onUpdateSource, onDelete, onCreateWebsitePage, priceUpdateStatuses, canManage],
  );
  const table = useTable({
    features: tableFeaturesConfig,
    data: filteredProducts,
    columns,
    initialState: { pagination: { pageIndex: 0, pageSize: 100 } },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    autoResetPageIndex: false,
    state: { sorting, columnVisibility },
  });

  useEffect(() => {
    const pageCount = Math.max(1, table.getPageCount());
    const currentPageIndex = table.state.pagination.pageIndex;
    if (currentPageIndex >= pageCount) table.setPageIndex(pageCount - 1);
  }, [filteredProducts.length, table]);

  // Brand and Source are filtered by the API, so count from the full list
  const totalCount = (filterOptionProducts.length ? filterOptionProducts : activeProducts).length;
  const hasQuickFilters = Object.values(quickFilters).some((values) => values.length > 0);
  const hasActiveFilters = Object.values(appliedFilters).some(Boolean) || hasQuickFilters;
  const searchBox = (
    <label className="relative block w-full sm:w-auto sm:min-w-56 sm:flex-1">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        type="search"
        value={searchTerm}
        onChange={(event) => {
          setSearchTerm(event.target.value);
          table.setPageIndex(0);
        }}
        placeholder="Search RAM products..."
        aria-label="Search RAM products"
        className="h-8 w-full rounded-full border border-input bg-background pl-9 pr-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
    </label>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">RAM inventory</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasActiveFilters || searchTerm.trim()
              ? `${filteredProducts.length} of ${totalCount} ${totalCount === 1 ? "product" : "products"}`
              : `${totalCount} ${totalCount === 1 ? "product" : "products"}`}
          </p>
        </div>
        {actions}
      </div>

      <InventoryFilterPanel
        search={searchBox}
        quickGroups={quickFilterGroups}
        quickSelected={quickFilters}
        onQuickToggle={(key, value) => {
          setQuickFilters((current) => toggleQuickFilter(current, key, value));
          table.setPageIndex(0);
        }}
        onQuickClear={(key) => {
          setQuickFilters((current) => key ? { ...current, [key]: [] } : {});
          table.setPageIndex(0);
        }}
        productLabel="RAM products"
        groups={filterGroups}
        filters={appliedFilters}
        canManage={canManage}
        costPriceVisible={columnVisibility.cost_price !== false}
        onCostPriceVisibilityChange={(visible) => table.getColumn("cost_price")?.toggleVisibility(visible)}
        reviewCount={needReviewCount}
        onShowReviews={onShowReviews}
        onApply={(nextFilters) => {
          table.setPageIndex(0);
          onApplyFilters?.(nextFilters);
        }}
      />

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={onRetry}>Try again</Button>
        </div>
      ) : isLoading ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />Loading RAM products...
        </div>
      ) : (
        <GpuTable
          table={table}
          resultCount={filteredProducts.length}
          emptyMessage={
            searchTerm
              ? `No RAM products match “${searchTerm}”.`
              : hasActiveFilters
                ? "No RAM products match these filters."
                : "No RAM available."
          }
        />
      )}
    </section>
  );
}
