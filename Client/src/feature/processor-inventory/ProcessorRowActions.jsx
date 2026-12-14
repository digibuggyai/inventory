import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { ProcessorFormSheet } from "./ProcessorFormSheet";

export function ProcessorRowActions({ processor, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={processor} productLabel="processor" />}
      {canManage && <GpuWebsitePageAction gpu={processor} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <ProcessorFormSheet mode="edit" processor={processor} onSubmit={(updates) => onUpdate(processor._id, updates)} />}
      {canManage && <GpuDeleteDialog gpu={processor} productLabel="Processor" onConfirm={() => onDelete(processor._id)} />}
    </div>
  );
}
