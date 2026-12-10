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
import { createGpuColumns } from "./columns";
import { getFilterOptions } from "./gpuFilterOptions";
import { GpuTable } from "./GpuTable";
import {
  REVIEW_FILTER_OPTIONS,
  STORE_FILTER_OPTIONS,
  WEBSITE_PAGE_FILTER_OPTIONS,
} from "../../lib/inventory-filter-options";

const emptyProducts = [];
const emptyResponse = { length: 0, gpus: emptyProducts };
const GPU_SEARCH_THRESHOLD = 0.35;

function normalizeGpuSearchText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(\d+)\s+gb\b/g, "$1gb")
    .replace(/\bgddr\s+(\d+)\b/g, "gddr$1")
    .replace(/\b(\d+)\s+x\b/g, "$1x")
    .replace(/\b(\d+)(ti|super)\b/g, "$1 $2")
    .trim();
}

function tokenizeGpuSearchText(value) {
  return normalizeGpuSearchText(value)
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      if (token === "geforce") return "gf";
      if (token === "graphics") return "graphic";
      return token;
    });
}

function createGpuSearchRecord(product) {
  const brandName =
    product.brand && typeof product.brand === "object"
      ? product.brand.name
      : product.brand;
  const tokens = new Set(
    [
      product.name,
      brandName,
      product.chipset,
      product.memory_size,
      product.memory_type,
      product.edition,
      product.cardLineUp,
      "GPU Graphics Card",
    ].flatMap(tokenizeGpuSearchText),
  );

  // RTX/GTX cards are GeForce products even when the title omits the word.
  if (tokens.has("rtx") || tokens.has("gtx")) {
    tokens.add("gf");
    tokens.add("nvidia");
  }

  if (tokens.has("rx")) {
    tokens.add("radeon");
    tokens.add("amd");
  }

  return {
    product,
    searchText: [...tokens].join(" "),
    tokens,
  };
}

function isExactGpuSearchToken(token) {
  // Protect model numbers, memory capacities, and short GPU/brand acronyms.
  return /\d/.test(token) || token.length <= 3;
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

export function GpuInventory({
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
  needReviewCount = 0,
  onShowReviews,
  canManage = false,
  onApplyFilters,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sorting, setSorting] = useState([]);
  const [columnVisibility, setColumnVisibility] = useState({});
  const products = response.gpus ?? emptyProducts;
  const activeProducts = useMemo(
    () => products.filter((product) => product.isactive === true),
    [products],
  );
  const productCount = activeProducts.length;

  const filterOptions = useMemo(
    () => getFilterOptions(filterOptionProducts.length ? filterOptionProducts : activeProducts),
    [filterOptionProducts, activeProducts],
  );
  const brandFilterOptions = filterOptions.brand;
  const filterGroups = useMemo(() => [
    {
      title: "Graphics card",
      fields: [
        { key: "brand.name", label: "Brand", options: brandFilterOptions },
        { key: "chipset", label: "Chipset", options: filterOptions.chipset },
        { key: "memory_size", label: "Memory size", options: filterOptions.memorySize },
        { key: "memory_type", label: "Memory type", options: filterOptions.memoryType },
        { key: "edition", label: "Edition", options: filterOptions.edition },
        { key: "cardLineUp", label: "Card lineup", options: filterOptions.cardLineUp },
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
  const gpuSearchIndex = useMemo(() => {
    const records = activeProducts.map(createGpuSearchRecord);

    return {
      records,
      fuse: new Fuse(records, {
        keys: ["searchText"],
        useTokenSearch: true,
        tokenMatch: "all",
        threshold: GPU_SEARCH_THRESHOLD,
      }),
    };
  }, [activeProducts]);
  const hasActiveFilters = Object.values(appliedFilters).some(Boolean);

  const filteredProducts = useMemo(() => {
    const queryTokens = tokenizeGpuSearchText(searchTerm);
    const query = queryTokens.join(" ");
    const matchingRecords = query
      ? gpuSearchIndex.fuse
          .search(query)
          .map(({ item }) => item)
          .filter((record) =>
            queryTokens.every(
              (token) =>
                !isExactGpuSearchToken(token) || record.tokens.has(token),
            ),
          )
      : gpuSearchIndex.records;

    return matchingRecords.map(({ product }) => product);
  }, [gpuSearchIndex, searchTerm]);

  const columns = useMemo(
    () =>
      createGpuColumns({
        onUpdate,
        onUpdateSource,
        onDelete,
        onCreateWebsitePage,
        priceUpdateStatuses,
        canManage,
      }),
    [
      onUpdate,
      onUpdateSource,
      onDelete,
      onCreateWebsitePage,
      priceUpdateStatuses,
      canManage,
    ],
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

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">GPU inventory</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {hasActiveFilters || searchTerm.trim()
            ? `${filteredProducts.length} of ${productCount} ${productCount === 1 ? "product" : "products"}`
            : `${productCount} ${productCount === 1 ? "product" : "products"}`}
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <InventoryFilterPanel
          productLabel="GPUs"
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
        <label className="relative block w-full lg:max-w-xs">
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
            placeholder="Search GPU products..."
            aria-label="Search GPU products"
            className="h-8 w-full rounded-full border border-input bg-background pl-9 pr-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </label>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5"
        >
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground"
        >
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Loading GPU products...
        </div>
      ) : (
        <GpuTable
          table={table}
          resultCount={filteredProducts.length}
          emptyMessage={
            searchTerm
              ? `No GPU products match “${searchTerm}”.`
              : hasActiveFilters
                ? "No GPU products match these filters."
                : "No GPU available."
          }
        />
      )}
    </section>
  );
}
