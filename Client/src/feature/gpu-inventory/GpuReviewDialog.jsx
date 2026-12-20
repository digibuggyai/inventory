import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CircleAlert, LoaderCircle, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getUserFriendlyError } from "../../lib/user-friendly-errors";
import { GpuCompetitorPrices } from "./GpuCompetitorPrices";
import { GpuSourceSelect } from "./GpuSourceSelect";
import { hidesCostPrice } from "@/lib/cost-price";

const PRICE_FIELDS = ["mrp_price", "sale_price", "cost_price"];
function priceValues(product) {
  return {
    mrp_price: String(product.mrp_price ?? product.mrp ?? ""),
    sale_price: String(product.sale_price ?? product.salePrice ?? ""),
    cost_price: String(product.cost_price ?? ""),
  };
}

export function GpuReviewDialog({
  categoryLabel = "GPU",
  open,
  onOpenChange,
  products,
  onSavePrices,
  onUpdateSource,
  onMarkReviewed,
  onReviewed,
}) {
  const productLabel = categoryLabel === "GPU" ? "GPU" : `${categoryLabel} product`;
  const productLabelPlural = categoryLabel === "GPU" ? "GPUs" : `${categoryLabel} products`;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/35 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-[60] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 sm:px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{productLabelPlural} needing review</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                Check competitor prices, update the source or prices if needed, then mark each product reviewed.
              </Dialog.Description>
            </div>
            <Dialog.Close render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close review window" />}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 sm:px-6 py-5">
            <p className="text-sm font-medium text-muted-foreground">
              {products.length} {products.length === 1 ? `${productLabel} needs` : `${productLabelPlural} need`} review
            </p>
            {products.length ? (
              products.map((product) => (
                <GpuReviewCard
                  key={`${product._id}-${product.mrp_price ?? product.mrp}-${product.sale_price ?? product.salePrice}-${product.cost_price}`}
                  product={product}
                  onSavePrices={onSavePrices}
                  onUpdateSource={onUpdateSource}
                  onMarkReviewed={onMarkReviewed}
                  onReviewed={onReviewed}
                />
              ))
            ) : (
              <p className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">
                All flagged {productLabelPlural.toLowerCase()} have been reviewed.
              </p>
            )}
          </div>

          <footer className="flex justify-end border-t px-4 sm:px-6 py-4">
            <Dialog.Close render={<Button type="button" variant="outline" />}>Close</Dialog.Close>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function GpuReviewCard({
  product,
  onSavePrices,
  onUpdateSource,
  onMarkReviewed,
  onReviewed,
}) {
  const [values, setValues] = useState(() => priceValues(product));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);

  const isDirty = PRICE_FIELDS.some((field) => {
    const raw = values[field].trim();
    const previous = product[field] ?? (field === "mrp_price" ? product.mrp : field === "sale_price" ? product.salePrice : null);
    if (raw === "") return previous != null && previous !== "";
    return previous == null || Number(raw) !== Number(previous);
  });

  function updateValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function savePrices(event) {
    event.preventDefault();
    setError("");

    const nextPrices = {};
    for (const field of ["mrp_price", "sale_price"]) {
      const raw = values[field].trim();
      const amount = Number(raw);
      const label = field === "mrp_price" ? "MRP" : "Quote price";
      if (!raw || !Number.isFinite(amount) || amount <= 0) {
        setError(`${label} must be greater than ₹0.`);
        return;
      }
      nextPrices[field] = amount;
    }

    const costRaw = values.cost_price.trim();
    if (costRaw) {
      const costPrice = Number(costRaw);
      if (!Number.isFinite(costPrice) || costPrice <= 0) {
        setError("Minimum price must be greater than ₹0.");
        return;
      }
      nextPrices.cost_price = costPrice;
    } else if (product.cost_price != null) {
      nextPrices.cost_price = null;
    }

    if (nextPrices.sale_price > nextPrices.mrp_price) {
      setError("Quote price can't be higher than the MRP.");
      return;
    }

    const updates = {};
    for (const field of PRICE_FIELDS) {
      const previous = product[field] ?? (field === "mrp_price" ? product.mrp : field === "sale_price" ? product.salePrice : null);
      const next = nextPrices[field];
      if (next !== undefined && (next === null ? previous != null : Number(previous) !== next)) {
        updates[field] = next;
      }
    }
    if (Object.keys(updates).length === 0) return;

    setIsSaving(true);
    try {
      await onSavePrices(product._id, updates);
    } catch (saveError) {
      setError(getUserFriendlyError(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  // onSavePrices is the category's normal product update (PATCH /v1/{category}/:id).
  // The server replaces the whole link list, so send the saved links plus the new one.
  async function addLink(link) {
    const links = (product.urls ?? []).map((url) => url.link);
    await onSavePrices(product._id, { urls: [...links, link] });
  }

  async function markReviewed() {
    if (isDirty || isSaving || isReviewing) return;
    setError("");
    setIsReviewing(true);
    try {
      await onMarkReviewed(product._id);
      onReviewed(product._id);
    } catch (reviewError) {
      setError(getUserFriendlyError(reviewError));
    } finally {
      setIsReviewing(false);
    }
  }

  return (
    <article className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)]">
        <div className="min-w-0 space-y-4">
          <h3 className="break-words text-base font-semibold leading-6">{product.name}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">Source</span>
            <GpuSourceSelect gpu={product} onUpdateSource={onUpdateSource} />
          </div>
          <form onSubmit={savePrices}>
            <div className={`grid grid-cols-1 gap-3 ${hidesCostPrice(product) ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
              <ReviewPriceField
                id={`review-${product._id}-mrp`}
                label="MRP"
                value={values.mrp_price}
                min="1"
                onChange={(value) => updateValue("mrp_price", value)}
                disabled={isSaving || isReviewing}
              />
              <ReviewPriceField
                id={`review-${product._id}-sale`}
                label="Quote price"
                value={values.sale_price}
                min="1"
                onChange={(value) => updateValue("sale_price", value)}
                disabled={isSaving || isReviewing}
              />
              {!hidesCostPrice(product) && (
                <ReviewPriceField
                  id={`review-${product._id}-cost`}
                  label="Minimum price"
                  value={values.cost_price}
                  min="1"
                  onChange={(value) => updateValue("cost_price", value)}
                  disabled={isSaving || isReviewing}
                />
              )}
            </div>
            {error && (
              <p role="alert" className="mt-3 flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {isDirty && (
                <Button type="submit" variant="outline" disabled={isSaving || isReviewing}>
                  {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  {isSaving ? "Saving prices..." : "Save price changes"}
                </Button>
              )}
              <Button
                type="button"
                onClick={markReviewed}
                disabled={isDirty || isSaving || isReviewing}
                title={isDirty ? "Save price changes before marking reviewed" : undefined}
              >
                {isReviewing && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                {isReviewing ? "Marking reviewed..." : "I reviewed this"}
              </Button>
            </div>
          </form>
        </div>

        <aside className="min-w-0 rounded-lg bg-muted/30 p-3">
          <h4 className="mb-2 text-sm font-semibold">Competitor prices</h4>
          <GpuCompetitorPrices gpu={product} onAddLink={addLink} limit={Infinity} />
        </aside>
      </div>
    </article>
  );
}

function ReviewPriceField({ id, label, value, min, onChange, disabled }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
        <Input
          id={id}
          type="number"
          min={min}
          step="1"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          placeholder="Not set"
          className="h-10 pl-8 tabular-nums"
        />
      </div>
    </Field>
  );
}
