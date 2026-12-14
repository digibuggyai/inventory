import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { GpuDeleteDialog } from "../gpu-inventory/GpuDeleteDialog";
import { GpuWebsitePageAction } from "../gpu-inventory/GpuWebsitePageAction";
import { MotherboardFormSheet } from "./MotherboardFormSheet";

export function MotherboardRowActions({ motherboard, onUpdate, onDelete, onCreateWebsitePage, canManage = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {!canManage && <ReportIssueDialog product={motherboard} productLabel="motherboard" />}
      {canManage && <GpuWebsitePageAction gpu={motherboard} onOpenOrCreate={onCreateWebsitePage} readOnly={!canManage} />}
      {canManage && <MotherboardFormSheet
        mode="edit"
        motherboard={motherboard}
        onSubmit={(updates) => onUpdate(motherboard._id, updates)}
      />}
      {canManage && <GpuDeleteDialog
        gpu={motherboard}
        productLabel="Motherboard"
        onConfirm={() => onDelete(motherboard._id)}
      />}
    </div>
  );
}
