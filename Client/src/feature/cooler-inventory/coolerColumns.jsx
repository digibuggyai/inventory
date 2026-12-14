import { createColumnHelper } from "@tanstack/react-table";

import { GpuCompetitorPrices } from "../gpu-inventory/GpuCompetitorPrices";
import { GpuPriceInput } from "../gpu-inventory/GpuPriceInput";
import { GpuPriceSyncTime } from "../gpu-inventory/GpuPriceSyncTime";
import { GpuSourceSelect } from "../gpu-inventory/GpuSourceSelect";
import { SortableHeader } from "../gpu-inventory/SortableHeader";
import { CoolerRowActions } from "./CoolerRowActions";

const columnHelper = createColumnHelper();
const sortable = (label) => ({ column }) => <SortableHeader column={column}>{label}</SortableHeader>;

function brandName(brand) {
  return typeof brand === "object" ? brand?.name ?? "" : brand ?? "";
}

function coolerDetails(cooler) {
  return [
    brandName(cooler.brand),
    cooler.coolerType?.toUpperCase(),
  ].filter(Boolean).join(" · ");
}

export function createCoolerColumns({ onUpdate, onUpdateSource, onDelete, onCreateWebsitePage, priceUpdateStatuses, canManage = false }) {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: sortable("Product"),
      meta: { align: "left", grow: true },
      cell: ({ row, getValue }) => (
        <div className="w-full min-w-60 whitespace-normal">
          <p className="line-clamp-2 font-medium leading-snug text-foreground" title={getValue()}>{getValue()}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{coolerDetails(row.original)}</p>
        </div>
      ),
    }),
    canManage ? columnHelper.accessor("mrp_price", {
      header: sortable("MRP"), meta: { align: "right" },
      cell: ({ row }) => <GpuPriceInput gpu={row.original} field="mrp_price" label="MRP" onUpdate={onUpdate} readOnly={!canManage} />,
    }) : null,
    columnHelper.accessor("sale_price", {
      header: sortable("Quote price"), meta: { align: "right" },
      cell: ({ row }) => <GpuPriceInput gpu={row.original} field="sale_price" label="Quote price" onUpdate={onUpdate} readOnly={!canManage} />,
    }),
    columnHelper.accessor("cost_price", {
      header: sortable("Minimum price"), meta: { align: "right" },
      cell: ({ row }) => <GpuPriceInput gpu={row.original} field="cost_price" label="Minimum price" onUpdate={onUpdate} readOnly={!canManage} />,
    }),
    columnHelper.display({
      id: "competitorPrices", header: "Competitor prices", meta: { align: "right" },
      cell: ({ row }) => <GpuCompetitorPrices gpu={row.original} canRequestLink={!canManage} />,
    }),
    columnHelper.accessor("source", {
      header: "Source",
      cell: ({ row }) => <GpuSourceSelect gpu={row.original} onUpdateSource={onUpdateSource} readOnly={!canManage} />,
    }),
    columnHelper.accessor(
      (cooler) => cooler.priceUpdatedByLink ? new Date(cooler.priceUpdatedByLink).getTime() : 0,
      {
        id: "lastPriceSync", header: sortable("Last price sync"), meta: { align: "left" },
        cell: ({ row }) => <GpuPriceSyncTime value={row.original.priceUpdatedByLink} priceChanged={priceUpdateStatuses[row.original._id] === "changed"} />,
      },
    ),
    columnHelper.display({
      id: "actions", header: () => <span className="sr-only">Actions</span>, meta: { align: "right" },
      cell: ({ row }) => (
        <CoolerRowActions
          cooler={row.original}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onCreateWebsitePage={onCreateWebsitePage}
          canManage={canManage}
        />
      ),
    }),
  ].filter(Boolean));
}
