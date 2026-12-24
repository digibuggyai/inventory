import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { MonitorFormSheet } from "./MonitorFormSheet";

export function MonitorRowActions({ monitor, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={monitor} productLabel="monitor" />}
      {canManage && <GpuWebsitePageAction gpu={monitor} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <MonitorFormSheet mode="edit" monitor={monitor} onSubmit={(updates) => onUpdate(monitor._id, updates)} />}
      {canManage && <GpuDeleteDialog gpu={monitor} productLabel="Monitor" onConfirm={() => onDelete(monitor._id)} />}
    </div>
  );
}
