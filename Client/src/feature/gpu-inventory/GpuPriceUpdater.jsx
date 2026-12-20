import { useState } from "react";
import {
  CircleAlert,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import api from "../../services/api";
import { getUserFriendlyError } from "../../lib/user-friendly-errors";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PAUSE_BETWEEN_MS = 1500; // gap between products, so stores aren't hit back to back
const MAX_WAIT_SECONDS = 180; // never wait longer than this for one store

// "vishalperipherals.com is rate-limiting us (HTTP 429); try again in 60s"
// -> { store: "vishalperipherals.com", seconds: 60 }, anything else -> null
function readRateLimit(message) {
  if (typeof message !== "string" || !/rate-limiting us|http 429/i.test(message)) return null;
  const seconds = Number(/try again in (\d+)s/i.exec(message)?.[1]) || 60;
  const store = /^(\S+) is rate-limiting us/i.exec(message)?.[1] ?? "A store";
  return { store, seconds: Math.min(seconds, MAX_WAIT_SECONDS) };
}

// Longest wait asked for by any store this product skipped (server's `skipped` list, if sent)
function waitFromSkipped(skipped) {
  if (!Array.isArray(skipped)) return null;
  return skipped
    .map((item) => readRateLimit(item?.message))
    .filter(Boolean)
    .sort((a, b) => b.seconds - a.seconds)[0] ?? null;
}

export function GpuPriceUpdater({
  gpus = [],
  products = gpus,
  onRefresh,
  onPriceUpdateComplete,
  categoryLabel = "GPU",
  responseKey = "gpus",
  enableReviewQueue = false,
  onShowReviews,
}) {
  const activeProducts = products.filter((product) => product.isactive === true);
  const productLabel = categoryLabel === "GPU" ? "GPU" : `${categoryLabel} product`;
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [results, setResults] = useState([]);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [waitNotice, setWaitNotice] = useState(""); // "vishalperipherals.com asked us to wait: 42s"
  const progressProductLabel =
    progress.total === 1 ? productLabel : `${categoryLabel} products`;
  const progressPercent =
    progress.total === 0
      ? 0
      : Math.round((progress.completed / progress.total) * 100);

  // Count down while a store asks us to slow down
  async function waitFor({ store, seconds }) {
    for (let left = seconds; left > 0; left -= 1) {
      setWaitNotice(`${store} asked us to slow down. Continuing in ${left}s…`);
      await sleep(1000);
    }
    setWaitNotice("");
  }

  // One product; if the store rate-limits the whole request, wait as asked and retry once
  async function updateOne(product) {
    try {
      return await api.patch(`/v1/comp/${product._id}/priceupdate`);
    } catch (error) {
      const limit = error.response?.status === 429
        ? readRateLimit(error.response?.data?.message)
        : null;
      if (!limit) throw error;
      await waitFor(limit);
      return api.patch(`/v1/comp/${product._id}/priceupdate`);
    }
  }

  async function handleUpdatePrices() {
    if (isUpdating || activeProducts.length === 0) return;

    setIsOpen(true);
    setIsUpdating(true);
    setIsRefreshing(false);
    setProgress({ completed: 0, total: activeProducts.length });
    setResults([]);

    const failures = [];
    const successfulIds = new Set();

    try {
      for (let index = 0; index < activeProducts.length; index += 1) {
        const product = activeProducts[index];

        try {
          const response = await updateOne(product);

          if (response.data?.status === "success") {
            successfulIds.add(product._id);
            // a store was skipped for rate-limiting: wait before the next product asks it again
            const skippedWait = waitFromSkipped(response.data?.skipped);
            if (skippedWait && index < activeProducts.length - 1) await waitFor(skippedWait);
          } else {
            const serverMessage =
              response.data?.message ?? response.data?.error ?? response.data?.data;
            failures.push({
              id: product._id,
              name: product.name,
              detail:
                typeof serverMessage === "string" && serverMessage
                  ? getUserFriendlyError(serverMessage)
                  : `The server answered but didn't confirm a price update for this ${productLabel}. Run the update again; if it keeps failing, check its store links in Edit (✏️).`,
            });
            setResults([...failures]);
          }
        } catch (error) {
          failures.push({
            id: product._id,
            name: product.name,
            detail: getUserFriendlyError(error),
          });
          setResults([...failures]);
        }

        setProgress({ completed: index + 1, total: activeProducts.length });
        if (index < activeProducts.length - 1) await sleep(PAUSE_BETWEEN_MS);
      }

      let latestResponse;
      if (onRefresh) {
        setIsRefreshing(true);
        latestResponse = await onRefresh();
      }

      if (enableReviewQueue) {
        const pendingReviews = (latestResponse?.[responseKey] ?? []).filter(
          (product) => product.needReview === true,
        );
        if (pendingReviews.length > 0) {
          setIsOpen(false);
          onShowReviews?.(pendingReviews);
        }
      }

      const latestProductsById = new Map(
        (latestResponse?.[responseKey] ?? []).map((product) => [product._id, product]),
      );
      const statuses = Object.fromEntries(
        activeProducts.map((product) => {
          const latestProduct = latestProductsById.get(product._id);
          const previousMrp = Number(product.mrp_price ?? product.mrp);
          const previousSalePrice = Number(product.sale_price ?? product.salePrice);
          const latestMrp = Number(latestProduct?.mrp_price ?? latestProduct?.mrp);
          const latestSalePrice = Number(
            latestProduct?.sale_price ?? latestProduct?.salePrice,
          );
          const priceChanged =
            successfulIds.has(product._id) &&
            latestProduct &&
            (latestMrp !== previousMrp ||
              latestSalePrice !== previousSalePrice);

          return [product._id, priceChanged ? "changed" : "unchanged"];
        }),
      );

      onPriceUpdateComplete?.(statuses);
    } finally {
      setWaitNotice("");
      setIsRefreshing(false);
      setIsUpdating(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={handleUpdatePrices}
        disabled={isUpdating || activeProducts.length === 0}
      >
        {isUpdating ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        {isUpdating ? "Updating prices..." : `Update all ${categoryLabel} prices`}
      </Button>

      <Sheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!isUpdating) setIsOpen(open);
        }}
      >
        <SheetContent
          className="w-full overflow-hidden sm:max-w-xl"
          showCloseButton={!isUpdating}
        >
          <SheetHeader className="border-b px-4 sm:px-6 py-5">
            <SheetTitle className="text-lg">{categoryLabel} price update</SheetTitle>
            <SheetDescription>
              {isUpdating
                ? isRefreshing
                  ? "Price checks are complete. Refreshing the inventory..."
                  : waitNotice
                    ? waitNotice
                    : `Checking ${categoryLabel} prices: ${progress.completed} of ${progress.total} completed.`
                : results.length > 0
                  ? `${results.length} ${results.length === 1 ? `${productLabel} was` : `${categoryLabel} products were`} not updated.`
                  : `All active ${categoryLabel} prices were checked successfully.`}
            </SheetDescription>
            {progress.total > 0 && (
              <div className="mt-3 flex items-center gap-3">
                <div
                  role="progressbar"
                  aria-label={`${categoryLabel} price update progress`}
                  aria-valuemin={0}
                  aria-valuemax={progress.total}
                  aria-valuenow={progress.completed}
                  aria-valuetext={`${progress.completed} of ${progress.total} ${progressProductLabel} processed`}
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="w-10 text-right text-xs font-medium tabular-nums text-muted-foreground">
                  {progressPercent}%
                </span>
              </div>
            )}
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 sm:px-6 py-5" aria-live="polite">
            <section aria-label="Price update results" className="space-y-3">
              {results.length > 0 ? (
                results.map((result) => (
                  <div key={result.id} className="rounded-lg border bg-card p-3">
                    <div className="flex items-start gap-2">
                      <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium leading-5">{result.name}</p>
                        <p className="mt-1 text-xs text-destructive">{result.detail}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center gap-2 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
                  {isUpdating ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                  {isUpdating
                    ? "No failed price updates so far."
                    : `All active ${categoryLabel} prices were checked successfully.`}
                </div>
              )}
            </section>

          </div>

          {!isUpdating ? (
            <SheetFooter className="border-t px-4 sm:px-6 py-4 sm:flex-row sm:justify-between">
              <p className="text-xs text-muted-foreground">
                {progress.total} active {progressProductLabel}{" "}
                checked
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
              >
                Close
              </Button>
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
