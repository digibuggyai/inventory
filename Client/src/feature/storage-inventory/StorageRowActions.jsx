import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { StorageFormSheet } from "./StorageFormSheet";

export function StorageRowActions({ storage, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={storage} productLabel="storage" />}
      {canManage && <GpuWebsitePageAction gpu={storage} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <StorageFormSheet
        mode="edit"
        storage={storage}
        onSubmit={(updates) => onUpdate(storage._id, updates)}
      />}
      {canManage && <GpuDeleteDialog
        gpu={storage}
        productLabel="Storage"
        onConfirm={() => onDelete(storage._id)}
      />}
    </div>
  );
}
