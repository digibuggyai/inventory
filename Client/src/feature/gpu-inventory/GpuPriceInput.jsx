import { useState } from "react";
import { Check, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  getUserFriendlyError,
  USER_ERROR_CODES,
} from "../../lib/user-friendly-errors";
import { hidesCostPrice } from "@/lib/cost-price";

function getGpuPrice(gpu, field) {
  if (field === "mrp_price") return gpu.mrp_price ?? gpu.mrp;
  if (field === "cost_price") return gpu.cost_price;
  return gpu.sale_price ?? gpu.salePrice;
}

export function GpuPriceInput({ gpu, field, label, onUpdate, readOnly = false }) {
  const currentPrice = getGpuPrice(gpu, field);
  const currentPriceKey = currentPrice == null ? "" : String(currentPrice);
  const [draft, setDraft] = useState(() => ({
    priceKey: currentPriceKey,
    value: currentPriceKey,
  }));
  const value = draft.priceKey === currentPriceKey ? draft.value : currentPriceKey;
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  // a changed value waits for the admin to confirm it (Enter or the check button)
  const isChanged = value.trim() !== currentPriceKey;

  function resetPrice() {
    setDraft({ priceKey: currentPriceKey, value: currentPriceKey });
    setError("");
  }

  async function savePrice() {
    if (isSaving) return;
    setError("");
    if (value.trim() === "") {
      if (currentPrice == null || currentPrice === "") return;
      setError("Enter a price greater than ₹0.");
      return;
    }

    const nextPrice = Number(value);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      setError("Enter a price greater than ₹0.");
      return;
    }

    const mrpPrice =
      field === "mrp_price" ? nextPrice : Number(getGpuPrice(gpu, "mrp_price"));
    const salePrice =
      field === "sale_price"
        ? nextPrice
        : Number(getGpuPrice(gpu, "sale_price"));

    if (
      (field === "mrp_price" || field === "sale_price") &&
      salePrice > mrpPrice
    ) {
      setError(
        getUserFriendlyError({
          code: USER_ERROR_CODES.salePriceExceedsMrp,
        }),
      );
      return;
    }

    if (nextPrice === Number(currentPrice)) {
      setDraft({ priceKey: currentPriceKey, value: currentPriceKey });
      return;
    }

    setIsSaving(true);

    try {
      await onUpdate(gpu._id, { [field]: nextPrice });
    } catch (updateError) {
      setError(getUserFriendlyError(updateError));
    } finally {
      setIsSaving(false);
    }
  }

  if (field === "cost_price" && hidesCostPrice(gpu)) {
    return (
      <span className="block whitespace-nowrap text-right text-muted-foreground">
        —
      </span>
    );
  }

  if (readOnly) {
    const displayPrice = currentPrice != null
      && currentPrice !== ""
      && Number.isFinite(Number(currentPrice))
      ? `₹${Number(currentPrice).toLocaleString("en-IN")}`
      : "—";

    return (
      <span className="block whitespace-nowrap text-right tabular-nums text-foreground">
        {displayPrice}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
        >
          ₹
        </span>
        {/* text, not number: scrolling over a number field changes its value */}
        <Input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required={currentPrice != null}
          value={value}
          title="Press Enter to save, Esc to undo"
          onChange={(event) => {
            setDraft({ priceKey: currentPriceKey, value: event.target.value });
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              savePrice();
            }
            if (event.key === "Escape") resetPrice();
          }}
          aria-label={`${label} for ${gpu.name}`}
          aria-busy={isSaving}
          aria-invalid={Boolean(error)}
          disabled={isSaving}
          className={`h-8 w-24 pl-5 pr-2 text-right tabular-nums ${
            isChanged ? "border-amber-500 focus-visible:border-amber-500 focus-visible:ring-amber-500/30" : ""
          }`}
        />
      </div>
      {isChanged && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={resetPrice}
            disabled={isSaving}
            aria-label={`Undo ${label} change for ${gpu.name}`}
            title="Undo (Esc)"
            className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={savePrice}
            disabled={isSaving}
            aria-label={`Save ${label} for ${gpu.name}`}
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
          className="max-w-40 whitespace-normal text-xs text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
