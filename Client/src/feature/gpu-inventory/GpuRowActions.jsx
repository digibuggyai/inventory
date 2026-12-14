import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "./GpuDeleteDialog";
import { GpuFormSheet } from "./GpuFormSheet";
import { GpuWebsitePageAction } from "./GpuWebsitePageAction";

export function GpuRowActions({ gpu, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={gpu} productLabel="GPU" />}
      {canManage && <GpuWebsitePageAction
        gpu={gpu}
        onOpenOrCreate={onCreateWebsitePage}
        readOnly={!canManage}
      />}
      {canManage && <GpuFormSheet
        mode="edit"
        gpu={gpu}
        onSubmit={(updates) => onUpdate(gpu._id, updates)}
      />}
      {canManage && <GpuDeleteDialog
        gpu={gpu}
        onConfirm={() => onDelete(gpu._id)}
      />}
    </div>
  );
}
