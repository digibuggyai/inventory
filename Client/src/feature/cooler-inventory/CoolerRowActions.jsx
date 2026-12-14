import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { CoolerFormSheet } from "./CoolerFormSheet";

export function CoolerRowActions({ cooler, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={cooler} productLabel="cooler" />}
      {canManage && <GpuWebsitePageAction gpu={cooler} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <CoolerFormSheet mode="edit" cooler={cooler} onSubmit={(updates) => onUpdate(cooler._id, updates)} />}
      {canManage && <GpuDeleteDialog gpu={cooler} productLabel="Cooler" onConfirm={() => onDelete(cooler._id)} />}
    </div>
  );
}
