import { createColumnHelper } from "@tanstack/react-table";

import { GpuSourceSelect } from "./GpuSourceSelect";
import { GpuCompetitorPrices } from "./GpuCompetitorPrices";
import { GpuPriceInput } from "./GpuPriceInput";
import { GpuPriceSyncTime } from "./GpuPriceSyncTime";
import { GpuRowActions } from "./GpuRowActions";
import { SortableHeader } from "./SortableHeader";

const columnHelper = createColumnHelper();

function titleCase(value = "") {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getBrandName(brand) {
  return typeof brand === "object" ? (brand?.name ?? "") : (brand ?? "");
}

function formatProductName(value = "") {
  return titleCase(value)
    .replace(/Amd/g, "AMD")
    .replace(/Rx/g, "RX")
    .replace(/(\d)gb\b/gi, "$1GB")
    .replace(/Gddr/g, "GDDR");
}

// "MSI · 16 GB GDDR7"
function productDetails(gpu) {
  const brand = formatProductName(getBrandName(gpu.brand));
  const size = gpu.memory_size ?? gpu.memSize;
  const type = String(gpu.memory_type ?? gpu.memType ?? "").toUpperCase();
  const memory = size ? `${size} GB ${type}`.trim() : "";
  return [brand, memory].filter(Boolean).join(" · ");
}

const sortable = (label) => ({ column }) => (
  <SortableHeader column={column}>{label}</SortableHeader>
);

export function createGpuColumns({
  onUpdate,
  onUpdateSource,
  onDelete,
  onCreateWebsitePage,
  priceUpdateStatuses,
  canManage = false,
}) {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: sortable("Product"),
      meta: { align: "left", grow: true },
      cell: ({ row, getValue }) => {
        const name = formatProductName(getValue());
        return (
          <div className="w-full min-w-60 whitespace-normal">
            <p className="line-clamp-2 font-medium leading-snug text-foreground" title={name}>
              {name}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {productDetails(row.original)}
            </p>
          </div>
        );
      },
    }),
    canManage ? columnHelper.accessor((gpu) => gpu.mrp_price ?? gpu.mrp, {
      id: "mrp",
      header: sortable("MRP"),
      meta: { align: "right" },
      cell: ({ row }) => (
        <GpuPriceInput gpu={row.original} field="mrp_price" label="MRP" onUpdate={onUpdate} readOnly={!canManage} />
      ),
    }) : null,
    columnHelper.accessor((gpu) => gpu.sale_price ?? gpu.salePrice, {
      id: "salePrice",
      header: sortable("Quote price"),
      meta: { align: "right" },
      cell: ({ row }) => (
        <GpuPriceInput
          gpu={row.original}
          field="sale_price"
          label="Quote price"
          onUpdate={onUpdate}
          readOnly={!canManage}
        />
      ),
    }),
    columnHelper.accessor("cost_price", {
      header: sortable("Minimum price"),
      meta: { align: "right" },
      cell: ({ row }) => (
        <GpuPriceInput
          gpu={row.original}
          field="cost_price"
          label="Minimum price"
          onUpdate={onUpdate}
          readOnly={!canManage}
        />
      ),
    }),
    columnHelper.display({
      id: "competitorPrices",
      header: "Competitor prices",
      meta: { align: "right" },
      cell: ({ row }) => <GpuCompetitorPrices gpu={row.original} canRequestLink={!canManage} />,
    }),
    columnHelper.accessor("source", {
      header: "Source",
      cell: ({ row }) => (
        <GpuSourceSelect gpu={row.original} onUpdateSource={onUpdateSource} readOnly={!canManage} />
      ),
    }),
    columnHelper.accessor(
      (gpu) => (gpu.priceUpdatedByLink ? new Date(gpu.priceUpdatedByLink).getTime() : 0),
      {
        id: "lastPriceSync",
        header: sortable("Last price sync"),
        meta: { align: "left" },
        cell: ({ row }) => (
          <GpuPriceSyncTime
            value={row.original.priceUpdatedByLink}
            priceChanged={priceUpdateStatuses[row.original._id] === "changed"}
          />
        ),
      },
    ),
    columnHelper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      meta: { align: "right" },
      cell: ({ row }) => (
        <GpuRowActions
          gpu={row.original}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onCreateWebsitePage={onCreateWebsitePage}
          canManage={canManage}
        />
      ),
    }),
  ].filter(Boolean));
}
