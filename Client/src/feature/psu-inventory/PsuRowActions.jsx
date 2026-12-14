import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { PsuFormSheet } from "./PsuFormSheet";

export function PsuRowActions({ psu, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={psu} productLabel="PSU" />}
      {canManage && <GpuWebsitePageAction gpu={psu} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <PsuFormSheet mode="edit" psu={psu} onSubmit={(updates) => onUpdate(psu._id, updates)} />}
      {canManage && <GpuDeleteDialog gpu={psu} productLabel="PSU" onConfirm={() => onDelete(psu._id)} />}
    </div>
  );
}
