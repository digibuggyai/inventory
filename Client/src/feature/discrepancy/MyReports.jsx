import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Flag, LoaderCircle, RefreshCw } from "lucide-react";

import { ReportIssueDialog } from "@/components/discrepancy/ReportIssueDialog";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_LABELS,
  DISCREPANCY_FIELD_LABELS,
  STATUS_LABELS,
  STATUS_STYLES,
  formatDiscrepancyValue,
} from "@/lib/discrepancy";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import api from "@/services/api";

const FILTERS = ["all", "pending", "resolved", "rejected"];

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

export function MyReports() {
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("all");
  const requestRef = useRef(0);

  const loadReports = useCallback(async (signal) => {
    const requestId = ++requestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const result = await api.get("/v1/discrepancy/mydiscrepancy", { signal });
      const list = result.data?.data?.data;
      if (requestId === requestRef.current) setReports(Array.isArray(list) ? list : []);
    } catch (error) {
      if (!signal?.aborted && requestId === requestRef.current) setLoadError(getUserFriendlyError(error));
    } finally {
      if (!signal?.aborted && requestId === requestRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => loadReports(controller.signal));
    return () => controller.abort();
  }, [loadReports]);

  async function cancelReport(id) {
    await api.delete(`/v1/discrepancy/${id}`);
    setReports((current) => current.filter((report) => report._id !== id));
  }

  function replaceReport(updated) {
    if (!updated?._id) {
      loadReports();
      return;
    }
    // the update response has componentId as a plain id, so keep the populated product
    setReports((current) => current.map((report) => (
      report._id === updated._id ? { ...report, ...updated, componentId: report.componentId } : report
    )));
  }

  const counts = Object.fromEntries(
    FILTERS.map((key) => [key, key === "all" ? reports.length : reports.filter((report) => report.status === key).length]),
  );
  const visible = filter === "all" ? reports : reports.filter((report) => report.status === filter);

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">My reports</h2>
          <p className="text-sm text-muted-foreground">Issues you reported on products, and what happened to them.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => loadReports()} disabled={isLoading}>
          <RefreshCw className={isLoading ? "animate-spin" : undefined} aria-hidden="true" />
          Refresh
        </Button>
      </header>

      <div role="tablist" aria-label="Filter reports by status" className="flex flex-wrap gap-2">
        {FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              filter === key ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted"
            }`}
          >
            {key === "all" ? "All" : STATUS_LABELS[key]}
            <span className="ml-1.5 tabular-nums opacity-70">{counts[key]}</span>
          </button>
        ))}
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <span>{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => loadReports()}>Retry</Button>
        </div>
      )}

      {isLoading && reports.length === 0 ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading your reports…</p>
      ) : visible.length === 0 && !loadError ? (
        <EmptyState hasReports={reports.length > 0} />
      ) : (
        <ul className="space-y-3">
          {visible.map((report) => (
            <li key={report._id}>
              <ReportCard report={report} onCancel={() => cancelReport(report._id)} onSaved={replaceReport} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyState({ hasReports }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
      <Flag className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium">{hasReports ? "No reports with this status" : "No reports yet"}</p>
      {!hasReports && (
        <p className="max-w-sm text-sm text-muted-foreground">
          Spot a wrong price or detail? Use the flag button on any product row to report it.
        </p>
      )}
    </div>
  );
}

function ReportCard({ report, onCancel, onSaved }) {
  const product = report.componentId;
  const categoryLabel = CATEGORY_LABELS[product?.category] ?? product?.category;

  return (
    <article className="rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium">{product?.name ?? "Product no longer exists"}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {categoryLabel && <>{categoryLabel} · </>}
            Reported {dateFormat.format(new Date(report.createdAt))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[report.status] ?? "bg-muted"}`}>
            {STATUS_LABELS[report.status] ?? report.status}
          </span>
          {report.status === "pending" && (
            <>
              {/* link requests are only cancelled, not edited */}
              {!report.discrepancies.some((item) => item.field === "add_url") && (
                <ReportIssueDialog product={product ?? { name: "this product" }} report={report} onSaved={onSaved} />
              )}
              <CancelReportDialog productName={product?.name} onConfirm={onCancel} />
            </>
          )}
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {report.discrepancies.map((item) => (
          <li key={item._id} className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <p className="text-xs font-medium text-muted-foreground">{DISCREPANCY_FIELD_LABELS[item.field] ?? item.field}</p>
            {item.field === "add_url" ? (
              <p className="mt-0.5 break-all font-medium">{item.correct}</p>
            ) : (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 break-all">
                <span className="text-muted-foreground line-through">{formatDiscrepancyValue(item.field, item.wrong)}</span>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="should be" />
                <span className="font-medium">{formatDiscrepancyValue(item.field, item.correct)}</span>
              </p>
            )}
            {item.remark && <p className="mt-1 text-xs text-muted-foreground">{item.remark}</p>}
          </li>
        ))}
      </ul>

      {report.reviewNote && (
        <div className="mt-3 border-l-2 pl-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Reviewer note</p>
          <p>{report.reviewNote}</p>
        </div>
      )}
    </article>
  );
}

function CancelReportDialog({ productName, onConfirm }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState("");

  async function handleCancel() {
    setError("");
    setIsCancelling(true);
    try {
      await onConfirm();
      setIsOpen(false);
    } catch (cancelError) {
      setError(getUserFriendlyError(cancelError));
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (isCancelling) return;
        setIsOpen(open);
        if (!open) setError("");
      }}
    >
      <Dialog.Trigger render={<Button type="button" variant="outline" size="sm" />}>Cancel report</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-popover p-6 text-popover-foreground shadow-xl outline-none">
          <Dialog.Title className="text-lg font-semibold">Cancel this report?</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">
            Your report on “{productName ?? "this product"}” will be removed and an admin won’t review it.
          </Dialog.Description>
          {error && <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close render={<Button type="button" variant="outline" disabled={isCancelling} />}>Keep it</Dialog.Close>
            <Button type="button" variant="destructive" disabled={isCancelling} onClick={handleCancel}>
              {isCancelling && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {isCancelling ? "Cancelling..." : "Cancel report"}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
