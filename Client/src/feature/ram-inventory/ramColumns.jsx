import { createColumnHelper } from "@tanstack/react-table";

import { GpuCompetitorPrices } from "../gpu-inventory/GpuCompetitorPrices";
import { GpuPriceInput } from "../gpu-inventory/GpuPriceInput";
import { GpuPriceSyncTime } from "../gpu-inventory/GpuPriceSyncTime";
import { GpuSourceSelect } from "../gpu-inventory/GpuSourceSelect";
import { SortableHeader } from "../gpu-inventory/SortableHeader";
import { RamRowActions } from "./RamRowActions";

const columnHelper = createColumnHelper();

function titleCase(value = "") {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function brandName(brand) {
  return typeof brand === "object" ? brand?.name ?? "" : brand ?? "";
}

function formatBrand(value) {
  const brand = String(value ?? "");
  return brand.length <= 3 ? brand.toUpperCase() : titleCase(brand);
}

function ramDetails(ram) {
  return [
    formatBrand(brandName(ram.brand)),
    ram.capacity ? `${ram.capacity} GB` : "",
    ram.ramType?.typeName,
  ].filter(Boolean).join(" · ");
}

const sortable = (label) => ({ column }) => (
  <SortableHeader column={column}>{label}</SortableHeader>
);

export function createRamColumns({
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
        const name = titleCase(getValue());
        return (
          <div className="w-full min-w-60 whitespace-normal">
            <p
              className="line-clamp-2 font-medium leading-snug text-foreground"
              title={name}
            >
              {name}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {ramDetails(row.original)}
            </p>
          </div>
        );
      },
    }),
    canManage ? columnHelper.accessor("mrp_price", {
      header: sortable("MRP"),
      meta: { align: "right" },
      cell: ({ row }) => (
        <GpuPriceInput
          gpu={row.original}
          field="mrp_price"
          label="MRP"
          onUpdate={onUpdate}
          readOnly={!canManage}
        />
      ),
    }) : null,
    columnHelper.accessor("sale_price", {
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
      (ram) => (ram.priceUpdatedByLink ? new Date(ram.priceUpdatedByLink).getTime() : 0),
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
        <RamRowActions
          ram={row.original}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onCreateWebsitePage={onCreateWebsitePage}
          canManage={canManage}
        />
      ),
    }),
  ].filter(Boolean));
}
