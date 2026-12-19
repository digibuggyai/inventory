import { useCallback, useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORY_LABELS } from "@/lib/discrepancy";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import api from "@/services/api";

// same limits as marginModel on the server
const MIN_MARGIN = -99;
const MAX_MARGIN = 100;
const EXAMPLE_PRICE = 10000;

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

// same math as addMargin in compContoller.js
const withMargin = (price, margin) => Math.round(price * (1 + margin / 100));
const rupees = (price) => `₹${price.toLocaleString("en-IN")}`;

function marginError(value) {
  if (value.trim() === "") return "Enter a margin.";
  const number = Number(value);
  if (!Number.isFinite(number)) return "Enter a number.";
  if (number < MIN_MARGIN || number > MAX_MARGIN) {
    return `Enter a margin from ${MIN_MARGIN}% to ${MAX_MARGIN}%.`;
  }
  return "";
}

export function MarginConfigurator() {
  const [margins, setMargins] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const requestRef = useRef(0);

  const loadMargins = useCallback(async (signal) => {
    const requestId = ++requestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const result = await api.get("/v1/margin", {
        params: { sort: "category" },
        signal,
      });
      const list = result.data?.data?.data;
      if (requestId === requestRef.current)
        setMargins(Array.isArray(list) ? list : []);
    } catch (error) {
      if (!signal?.aborted && requestId === requestRef.current)
        setLoadError(getUserFriendlyError(error));
    } finally {
      if (!signal?.aborted && requestId === requestRef.current)
        setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => loadMargins(controller.signal));
    return () => controller.abort();
  }, [loadMargins]);

  function replaceMargin(updated) {
    setMargins((current) =>
      current.map((item) => (item._id === updated._id ? updated : item)),
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          Margins
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Added to the quote price when a price updates from its links.
        </p>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5"
        >
          <p className="text-sm text-destructive">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadMargins()}
          >
            Retry
          </Button>
        </div>
      ) : isLoading && margins.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Loading margins...
        </div>
      ) : (
        <div className="w-fit max-w-full overflow-hidden rounded-xl border bg-card">
          <div className="relative overflow-x-auto">
            <table className="border-collapse text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b">
                  <th className="h-10 whitespace-nowrap px-5 text-left text-xs font-medium text-muted-foreground">
                    Category
                  </th>
                  <th className="h-10 whitespace-nowrap px-5 text-right text-xs font-medium text-muted-foreground">
                    Margin
                  </th>
                  <th className="h-10 whitespace-nowrap px-5 text-right text-xs font-medium text-muted-foreground">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {margins.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="h-28 px-4 text-center text-sm text-muted-foreground"
                    >
                      No margins are saved yet. Run the margin seed script on
                      the server first.
                    </td>
                  </tr>
                ) : (
                  margins.map((item) => (
                    <MarginRow
                      key={item._id}
                      item={item}
                      onSaved={replaceMargin}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loadError && margins.length > 0 && (
        <p className="max-w-2xl text-[0.9rem] text-muted-foreground">
          <span className="font-medium text-foreground">Note:</span> A margin
          change applies to each product the next time its price is updated.
        </p>
      )}
    </section>
  );
}

function MarginRow({ item, onSaved }) {
  const savedKey = String(item.margin);
  // reset the draft whenever the saved margin changes (e.g. after Refresh)
  const [draft, setDraft] = useState(() => ({ savedKey, value: savedKey }));
  const value = draft.savedKey === savedKey ? draft.value : savedKey;
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const label = CATEGORY_LABELS[item.category] ?? item.category;
  // a changed value waits for the admin to confirm it (Enter or the check button)
  const isChanged = value.trim() !== savedKey;

  function resetMargin() {
    setDraft({ savedKey, value: savedKey });
    setError("");
  }
  const preview = marginError(value)
    ? null
    : withMargin(EXAMPLE_PRICE, Number(value));

  async function saveMargin() {
    if (isSaving) return;
    const message = marginError(value);
    if (message) {
      setError(message);
      return;
    }
    if (Number(value) === item.margin) {
      setDraft({ savedKey, value: savedKey }); // e.g. "2.0" back to "2"
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      const result = await api.patch(`/v1/margin/${item._id}`, {
        margin: Number(value),
      });
      const updated = result.data?.data?.data;
      if (updated) onSaved(updated);
      setJustSaved(true);
    } catch (saveError) {
      setError(getUserFriendlyError(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <tr className="border-b transition-colors last:border-0 hover:bg-muted/30">
      <td className="whitespace-nowrap px-5 py-2.5 align-middle">
        <div className="font-medium">{label}</div>
        <div className="text-xs tabular-nums text-muted-foreground">
          {rupees(EXAMPLE_PRICE)} → {preview === null ? "—" : rupees(preview)}
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-2.5 align-middle">
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            {justSaved && !isChanged && !isSaving && (
              <Check
                className="size-3.5 text-emerald-600 dark:text-emerald-400"
                aria-label="Saved"
              />
            )}
            <div className="relative">
              {/* text, not number: scrolling over a number field changes its value */}
              <Input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={value}
                title="Press Enter to save, Esc to undo"
                onChange={(event) => {
                  setDraft({ savedKey, value: event.target.value });
                  setError("");
                  setJustSaved(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    saveMargin();
                  }
                  if (event.key === "Escape") resetMargin();
                }}
                aria-label={`Margin for ${label}`}
                aria-invalid={Boolean(error)}
                aria-busy={isSaving}
                disabled={isSaving}
                className={`h-8 w-20 pl-2 pr-5 text-right tabular-nums ${
                  isChanged
                    ? "border-amber-500 focus-visible:border-amber-500 focus-visible:ring-amber-500/30"
                    : ""
                }`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
              >
                %
              </span>
            </div>
          </div>
          {isChanged && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetMargin}
                disabled={isSaving}
                aria-label={`Undo margin change for ${label}`}
                title="Undo (Esc)"
                className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={saveMargin}
                disabled={isSaving}
                aria-label={`Save margin for ${label}`}
                title="Save (Enter)"
                className="inline-flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <Check className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="max-w-48 whitespace-normal text-right text-xs text-destructive"
            >
              {error}
            </p>
          )}
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-2.5 text-right align-middle text-muted-foreground">
        {item.updatedAt ? dateFormat.format(new Date(item.updatedAt)) : "—"}
      </td>
    </tr>
  );
}
