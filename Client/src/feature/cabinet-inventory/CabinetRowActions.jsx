import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { CabinetFormSheet } from "./CabinetFormSheet";

export function CabinetRowActions({ cabinet, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={cabinet} productLabel="cabinet" />}
      {canManage && <GpuWebsitePageAction gpu={cabinet} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <CabinetFormSheet mode="edit" cabinet={cabinet} onSubmit={(updates) => onUpdate(cabinet._id, updates)} />}
      {canManage && <GpuDeleteDialog gpu={cabinet} productLabel="Cabinet" onConfirm={() => onDelete(cabinet._id)} />}
    </div>
  );
}
