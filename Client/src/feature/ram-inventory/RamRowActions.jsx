import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { RamFormSheet } from "./RamFormSheet";

export function RamRowActions({ ram, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={ram} productLabel="RAM" />}
      {canManage && <GpuWebsitePageAction gpu={ram} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <RamFormSheet
        mode="edit"
        ram={ram}
        onSubmit={(updates) => onUpdate(ram._id, updates)}
      />}
      {canManage && <GpuDeleteDialog
        gpu={ram}
        productLabel="RAM"
        onConfirm={() => onDelete(ram._id)}
      />}
    </div>
  );
}
