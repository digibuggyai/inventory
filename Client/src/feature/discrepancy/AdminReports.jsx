import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Check, CircleCheck, Flag, LoaderCircle, RefreshCw, Wrench, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CATEGORY_LABELS,
  DISCREPANCY_FIELD_LABELS,
  STATUS_LABELS,
  SOURCE_OPTIONS,
  STATUS_STYLES,
  formatDiscrepancyValue,
} from "@/lib/discrepancy";
import { PRICE_SOURCE_NAMES, detectPriceSource } from "@/feature/gpu-inventory/priceSources";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import api from "@/services/api";

const FILTERS = ["pending", "resolved", "rejected", "all"];

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

const isPriceField = (field) => field === "sale_price" || field === "cost_price";

// a website page can only be created with one of these (same as the inventory "Create page" form)
const PAGE_SOURCES = SOURCE_OPTIONS.filter((option) => option.value === "avs" || option.value === "digibuggy");

const hasWebsitePage = (product) => Boolean(product?.isWebsitePage || product?.individualPageLink);

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

const popupClass =
  "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-popover p-6 text-popover-foreground shadow-xl outline-none";

// ---------- how a reported item is applied to the product ----------

// What the product has for this field right now
function liveValue(field, product) {
  if (field === "urls" || field === "add_url") return (product.urls ?? []).map((url) => url.link);
  return product[field];
}

// The request that changes the product, using the routes the inventory pages already use.
// `value` is what the admin chose (starts as the user's suggestion).
// Returns { url, body } or throws a message the admin can act on.
function buildFix(item, product, value) {
  const { category, _id } = product;

  if (item.field === "source") {
    // source has its own route (it also updates stock on DigiBuggy)
    return { url: `/v1/comp/${_id}/stock`, body: { source: value } };
  }

  if (item.field === "add_url") {
    const store = detectPriceSource(value);
    if (!store) throw new Error(`Not an ${PRICE_SOURCE_NAMES} product link.`);
    const saved = product.urls ?? [];
    if (saved.some((url) => url.siteName === store.siteName)) {
      throw new Error(`This product already has a link from ${store.label}. Change it from the product's edit form, or reject this request.`);
    }
    // the server replaces the whole list, so send the saved links plus the new one
    return { url: `/v1/${category}/${_id}`, body: { urls: [...saved.map((url) => url.link), value] } };
  }

  if (item.field === "urls") {
    const links = (product.urls ?? []).map((url) => url.link);
    if (links.length === 0) return { url: `/v1/${category}/${_id}`, body: { urls: [value] } };
    if (!links.includes(item.wrong)) {
      throw new Error("The reported link isn't on this product any more. Edit the product's links from its inventory page.");
    }
    // the server replaces the whole list, so send every link with the wrong one swapped
    return { url: `/v1/${category}/${_id}`, body: { urls: links.map((link) => (link === item.wrong ? value : link)) } };
  }

  return { url: `/v1/${category}/${_id}`, body: { [item.field]: isPriceField(item.field) ? Number(value) : value } };
}

// ---------- page ----------

export function AdminReports() {
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("pending");
  const requestRef = useRef(0);

  const loadReports = useCallback(async (signal) => {
    const requestId = ++requestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const result = await api.get("/v1/discrepancy", { params: { sort: "-createdAt", limit: 1000 }, signal });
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

  function replaceReport(updated) {
    // the PATCH response has plain ids, so keep the populated reporter and product
    setReports((current) => current.map((report) => (
      report._id === updated._id
        ? { ...report, ...updated, userId: report.userId, componentId: report.componentId }
        : report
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
          <h2 className="text-2xl font-semibold tracking-tight">Reports</h2>
          <p className="text-sm text-muted-foreground">Issues users reported on products. Apply the fixes, then resolve or reject.</p>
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
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading reports…</p>
      ) : visible.length === 0 && !loadError ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center">
          <Flag className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{filter === "pending" ? "Nothing to review" : "No reports here"}</p>
          {filter === "pending" && <p className="text-sm text-muted-foreground">New reports from users will show up here.</p>}
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((report) => (
            <li key={report._id}>
              <AdminReportCard report={report} onReviewed={replaceReport} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AdminReportCard({ report, onReviewed }) {
  const product = report.componentId;
  const reporter = report.userId;
  const isPending = report.status === "pending";
  // which items were applied in this session (not stored on the server)
  const [applied, setApplied] = useState({});
  const itemsLeft = report.discrepancies.filter((item) => !applied[item._id]).length;

  return (
    <article className="rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium">{product?.name ?? "Product no longer exists"}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {product?.category && <>{CATEGORY_LABELS[product.category] ?? product.category} · </>}
            By {reporter?.name ?? "a deleted user"}
            {reporter?.email && <> ({reporter.email})</>}
            {" · "}
            {dateFormat.format(new Date(report.createdAt))}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[report.status] ?? "bg-muted"}`}>
          {STATUS_LABELS[report.status] ?? report.status}
        </span>
      </div>

      <ul className="mt-3 space-y-2">
        {report.discrepancies.map((item) => (
          <li key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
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
              {item.remark && <p className="mt-1 text-xs text-muted-foreground">“{item.remark}”</p>}
            </div>
            {isPending && product && (
              applied[item._id] ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="size-3.5" aria-hidden="true" /> Applied
                </span>
              ) : (
                <ApplyFixDialog
                  item={item}
                  reportId={report._id}
                  productId={product._id}
                  category={product.category}
                  // the last item left also resolves the report
                  resolvesReport={itemsLeft === 1}
                  itemsLeft={itemsLeft}
                  onApplied={() => setApplied((current) => ({ ...current, [item._id]: true }))}
                  onResolved={onReviewed}
                />
              )
            )}
          </li>
        ))}
      </ul>

      {report.reviewNote && (
        <div className="mt-3 border-l-2 pl-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Reviewer note</p>
          <p>{report.reviewNote}</p>
        </div>
      )}

      {isPending && (
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <ReviewDialog report={report} status="rejected" onReviewed={onReviewed} />
        </div>
      )}
    </article>
  );
}

// ---------- apply one reported change to the product ----------

function ApplyFixDialog({ item, reportId, productId, category, resolvesReport, itemsLeft, onApplied, onResolved }) {
  const [isOpen, setIsOpen] = useState(false);
  const [product, setProduct] = useState(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState("");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  // only used when a source fix has to create the website page first
  const [costPrice, setCostPrice] = useState("");
  const [pageSource, setPageSource] = useState("");
  // the product was changed, but resolving the report failed: a retry only resolves
  const [productDone, setProductDone] = useState(false);

  async function handleOpenChange(open) {
    if (isApplying) return;
    setIsOpen(open);
    if (!open) return;
    // load the product as it is now, so the admin sees what will really change
    setProduct(null);
    setError("");
    setValue(item.correct == null ? "" : String(item.correct)); // start from the user's suggestion
    setNote("");
    setProductDone(false);
    setPageSource("");
    setIsLoadingProduct(true);
    try {
      const result = await api.get(`/v1/${category}/${productId}`);
      const loaded = result.data?.data?.data ?? null;
      setProduct(loaded);
      setCostPrice(loaded?.cost_price > 0 ? String(loaded.cost_price) : "");
    } catch (loadError) {
      setError(getUserFriendlyError(loadError));
    } finally {
      setIsLoadingProduct(false);
    }
  }

  const label = DISCREPANCY_FIELD_LABELS[item.field] ?? item.field;
  const now = product ? liveValue(item.field, product) : null;
  const nowText = Array.isArray(now) ? (now.length ? now.join("\n") : "No link saved") : formatDiscrepancyValue(item.field, now);
  const newValue = value.trim();
  const alreadyFixed = Boolean(product) && newValue !== "" && (item.field === "add_url"
    ? now.some((link) => link.replace(/\.js$/i, "") === newValue.replace(/\.js$/i, ""))
    : Array.isArray(now)
    ? now.includes(newValue) && !now.includes(item.wrong)
    : String(now) === newValue);
  const valueId = `fix-value-${item._id}`;
  // source can only change on a product that has a website page, so create it first
  const needsPage = item.field === "source" && Boolean(product) && !hasWebsitePage(product) && !alreadyFixed;

  async function handleApply() {
    setError("");
    if (!newValue) {
      setError("Enter the new value.");
      return;
    }
    if (isPriceField(item.field) && !(Number(newValue) > 0)) {
      setError("Enter a price above 0.");
      return;
    }
    // nothing to send when the product already has this value
    const skipProduct = productDone || alreadyFixed;
    let createPage = null;
    let fix = null;
    if (!skipProduct && needsPage) {
      const parsedCostPrice = Number(costPrice);
      if (!(parsedCostPrice > 0)) {
        setError("Enter a minimum price above 0 to create the page.");
        return;
      }
      // AVS / DigiBuggy: creating the page sets the source, so that is the whole fix.
      // Back-to-back: create the page with AVS or DigiBuggy, then switch it.
      const isPageSource = PAGE_SOURCES.some((option) => option.value === newValue);
      if (!isPageSource && !pageSource) {
        setError("Choose AVS or DigiBuggy for the new page.");
        return;
      }
      createPage = { source: isPageSource ? newValue : pageSource, cost_price: parsedCostPrice };
      if (!isPageSource) fix = { url: `/v1/comp/${product._id}/stock`, body: { source: newValue } };
    } else if (!skipProduct) {
      try {
        fix = buildFix(item, product, newValue);
      } catch (buildError) {
        setError(buildError.message);
        return;
      }
    }

    // a new page opens in a new tab so the admin can finish it (images etc.).
    // The tab must be opened right on the click, or the browser blocks it as a pop-up.
    let pageWindow = null;
    if (createPage) {
      pageWindow = window.open("about:blank", "_blank");
      if (!pageWindow) {
        setError("Allow pop-ups so the new product page can open after it is created.");
        return;
      }
      pageWindow.opener = null;
    }

    setIsApplying(true);
    // 1) change the product (creating its website page first if needed)
    if (!skipProduct) {
      try {
        if (createPage) {
          await api.patch(`/v1/comp/${product._id}/createpage`, createPage);
          // the page exists now: a retry must not try to create it again
          setProduct((current) => ({ ...current, isWebsitePage: true, ...createPage }));
        }
        if (fix) await api.patch(fix.url, fix.body);
      } catch (applyError) {
        if (pageWindow && !pageWindow.closed && pageWindow.location.href === "about:blank") pageWindow.close();
        setError(getUserFriendlyError(applyError));
        setIsApplying(false);
        return;
      }
      setProductDone(true);
    }

    // 2) open the new page (the server saved its link when it created it)
    if (pageWindow) {
      try {
        const result = await api.get(`/v1/${category}/${productId}`);
        const link = result.data?.data?.data?.individualPageLink;
        if (!link) throw new Error("no link");
        if (!pageWindow.closed) pageWindow.location.replace(link);
      } catch {
        if (!pageWindow.closed) pageWindow.close();
        setError("The page was created, but its link couldn't be opened. Open it from the product's inventory row.");
      }
    }

    // 3) last item: mark the report resolved
    if (resolvesReport) {
      try {
        const result = await api.patch(`/v1/discrepancy/${reportId}`, {
          status: "resolved",
          ...(note.trim() ? { reviewNote: note.trim() } : {}),
        });
        setIsApplying(false);
        setIsOpen(false);
        onApplied();
        onResolved(result.data?.data?.data);
      } catch (resolveError) {
        setIsApplying(false);
        setError(
          `${skipProduct ? "The report" : "The fix was applied, but the report"} couldn't be marked resolved: ${getUserFriendlyError(resolveError)}`,
        );
      }
      return;
    }

    setIsApplying(false);
    setIsOpen(false);
    onApplied();
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Trigger render={<Button type="button" variant="outline" size="sm" />}>
        <Wrench aria-hidden="true" />
        Apply fix
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className={popupClass}>
          <Dialog.Title className="text-lg font-semibold">{resolvesReport ? "Apply fix and resolve?" : "Apply this fix?"}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            {item.field === "add_url"
              ? "This adds the link to the product’s price links."
              : `This changes the product’s ${label.toLowerCase()} here and on the DigiBuggy website.`}
            {resolvesReport
              ? " The report is then marked resolved."
              : ` ${itemsLeft - 1} more issue${itemsLeft - 1 === 1 ? "" : "s"} on this report after this one.`}
          </Dialog.Description>

          {isLoadingProduct ? (
            <p role="status" className="mt-4 text-sm text-muted-foreground">Loading the product…</p>
          ) : product && (
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Product has now</dt>
                <dd className="mt-0.5 whitespace-pre-line break-all">{nowText}</dd>
              </div>
              {item.field === "urls" && (
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Link to replace</dt>
                  <dd className="mt-0.5 break-all text-muted-foreground line-through">{item.wrong}</dd>
                </div>
              )}
              <div>
                <dt>
                  <label htmlFor={valueId} className="text-xs font-medium text-muted-foreground">
                    {item.field === "urls" ? "New link" : item.field === "add_url" ? "Link to add" : "Change to"}
                  </label>
                </dt>
                <dd className="mt-1">
                  {item.field === "source" ? (
                    <select id={valueId} value={value} disabled={isApplying} onChange={(event) => { setValue(event.target.value); setError(""); }} className={selectClass}>
                      {SOURCE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="relative">
                      {isPriceField(item.field) && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>}
                      <Input
                        id={valueId}
                        type={isPriceField(item.field) ? "number" : "text"}
                        min={isPriceField(item.field) ? "1" : undefined}
                        step={isPriceField(item.field) ? "1" : undefined}
                        value={value}
                        disabled={isApplying}
                        onChange={(event) => { setValue(event.target.value); setError(""); }}
                        className={`h-10 ${isPriceField(item.field) ? "pl-8" : ""}`}
                      />
                    </div>
                  )}
                  {String(item.correct) !== newValue && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      User suggested {formatDiscrepancyValue(item.field, item.correct)}{" "}
                      <button type="button" className="underline underline-offset-2" onClick={() => setValue(String(item.correct))}>Use it</button>
                    </p>
                  )}
                </dd>
              </div>
              {alreadyFixed && (
                <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-emerald-800 dark:text-emerald-300">
                  The product already has this value, so nothing on the product will change.
                </p>
              )}
              {needsPage && (
                <div className="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                  <p className="text-amber-900 dark:text-amber-200">
                    This product has no website page yet, and its source can only change once it has one. Applying will create the page on DigiBuggy first.
                  </p>
                  {!PAGE_SOURCES.some((option) => option.value === newValue) && (
                    <div>
                      <div>
                        <label htmlFor={`${valueId}-page-source`} className="text-xs font-medium text-muted-foreground">
                          Create the page as<span className="text-destructive" aria-hidden="true"> *</span>
                        </label>
                      </div>
                      <div className="mt-1">
                        <select id={`${valueId}-page-source`} required value={pageSource} disabled={isApplying} onChange={(event) => { setPageSource(event.target.value); setError(""); }} className={selectClass}>
                          <option value="" disabled>Choose a source</option>
                          {PAGE_SOURCES.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                        <p className="mt-1 text-xs text-muted-foreground">A page can only be created as AVS or DigiBuggy. It is switched to {formatDiscrepancyValue("source", newValue)} right after.</p>
                      </div>
                    </div>
                  )}
                  <div>
                    <div>
                      <label htmlFor={`${valueId}-cost`} className="text-xs font-medium text-muted-foreground">Minimum price<span className="text-destructive" aria-hidden="true"> *</span></label>
                    </div>
                    <div className="relative mt-1">
                      <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                      <Input
                        id={`${valueId}-cost`}
                        required
                        type="number"
                        min="1"
                        step="1"
                        value={costPrice}
                        disabled={isApplying}
                        onChange={(event) => { setCostPrice(event.target.value); setError(""); }}
                        className="h-10 pl-8"
                      />
                    </div>
                  </div>
                </div>
              )}
              {resolvesReport && (
                <div>
                  <dt>
                    <label htmlFor={`${valueId}-note`} className="text-xs font-medium text-muted-foreground">
                      Note for the user <span className="font-normal">(optional)</span>
                    </label>
                  </dt>
                  <dd className="mt-1">
                    <textarea
                      id={`${valueId}-note`}
                      rows={2}
                      value={note}
                      disabled={isApplying}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="e.g. Price updated, thanks"
                      className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </dd>
                </div>
              )}
            </dl>
          )}

          {error && <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close render={<Button type="button" variant="outline" disabled={isApplying} />}>Cancel</Dialog.Close>
            <Button type="button" disabled={!product || isApplying} onClick={handleApply}>
              {isApplying && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {isApplying
                ? "Saving..."
                : (alreadyFixed || productDone)
                  ? (resolvesReport ? "Mark as resolved" : "Mark as done")
                  : needsPage
                    ? (resolvesReport ? "Create page & resolve" : "Create page & apply")
                    : (resolvesReport ? "Apply fix & resolve" : "Apply fix")}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------- resolve / reject with a note ----------

function ReviewDialog({ report, status, onReviewed }) {
  const isResolve = status === "resolved";
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const noteId = `review-note-${report._id}-${status}`;

  function handleOpenChange(open) {
    if (isSaving) return;
    setIsOpen(open);
    if (open) {
      setNote("");
      setError("");
    }
  }

  async function handleSave() {
    if (!isResolve && !note.trim()) {
      setError("Tell the user why it was rejected.");
      return;
    }
    setError("");
    setIsSaving(true);
    try {
      const result = await api.patch(`/v1/discrepancy/${report._id}`, {
        status,
        ...(note.trim() ? { reviewNote: note.trim() } : {}),
      });
      setIsOpen(false);
      onReviewed(result.data?.data?.data);
    } catch (saveError) {
      setError(getUserFriendlyError(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Trigger render={<Button type="button" variant={isResolve ? "default" : "outline"} size="sm" />}>
        {isResolve ? <CircleCheck aria-hidden="true" /> : <X aria-hidden="true" />}
        {isResolve ? "Resolve" : "Reject"}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className={popupClass}>
          <Dialog.Title className="text-lg font-semibold">{isResolve ? "Resolve this report?" : "Reject this report?"}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            {isResolve
              ? "Do this after applying the fixes. The user will see it as resolved."
              : "Nothing on the product changes. The user will see your reason."}
          </Dialog.Description>

          <label htmlFor={noteId} className="mt-4 block text-sm font-medium">
            Note for the user{" "}
            <span className="font-normal text-muted-foreground">{isResolve ? "(optional)" : "(required)"}</span>
          </label>
          <textarea
            id={noteId}
            rows={3}
            value={note}
            disabled={isSaving}
            onChange={(event) => {
              setNote(event.target.value);
              setError("");
            }}
            placeholder={isResolve ? "e.g. Price updated, thanks" : "e.g. The current price is correct"}
            className="mt-1.5 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />

          {error && <p role="alert" className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close render={<Button type="button" variant="outline" disabled={isSaving} />}>Cancel</Dialog.Close>
            <Button type="button" variant={isResolve ? "default" : "destructive"} disabled={isSaving} onClick={handleSave}>
              {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {isSaving ? "Saving..." : isResolve ? "Resolve" : "Reject"}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
