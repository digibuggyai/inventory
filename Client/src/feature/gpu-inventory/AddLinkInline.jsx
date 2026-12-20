import { useId, useState } from "react";
import { Check, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import { PRICE_SOURCE_NAMES, detectPriceSource } from "./priceSources";
import { MissingStoreBadge } from "./StoreBadge";

// Admin: "+ MD" row that opens a small field to add the missing store's link right away.
// `missing` = every store the product has no link for (any of them is accepted).
export function AddLinkInline({ store, missing, productName, onAdd }) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function close() {
    setIsOpen(false);
    setLink("");
    setError("");
  }

  async function save() {
    if (isSaving) return;
    const value = link.trim();
    const source = detectPriceSource(value);
    if (!value) return setError("Paste a product link.");
    if (!source) return setError(`Not an ${PRICE_SOURCE_NAMES} product link.`);
    if (!missing.some((item) => item.siteName === source.siteName)) {
      return setError(`This product already has a link from ${source.label}.`);
    }

    setError("");
    setIsSaving(true);
    try {
      await onAdd(value); // the row disappears once the product has this store's link
    } catch (saveError) {
      setError(getUserFriendlyError(saveError));
      setIsSaving(false);
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Add a ${store.label} link to ${productName}`}
        className="group -mx-1 grid grid-cols-[3.5rem_5.5rem] items-center gap-x-1 rounded px-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <MissingStoreBadge source={store} />
        <span className="text-right text-xs font-medium text-muted-foreground group-hover:text-foreground">
          Add link
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-1 py-0.5">
      <div className="flex items-center gap-1">
        <Input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="off"
          autoFocus
          value={link}
          placeholder={`Paste ${store.label} link`}
          disabled={isSaving}
          onChange={(event) => {
            setLink(event.target.value);
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              save();
            }
            if (event.key === "Escape") {
              event.stopPropagation(); // close the field, not the review window
              close();
            }
          }}
          aria-label={`${store.label} link for ${productName}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-8 min-w-0 flex-1 text-sm"
        />
        <button
          type="button"
          onClick={close}
          disabled={isSaving}
          aria-label="Cancel"
          title="Cancel (Esc)"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={save}
          disabled={isSaving}
          aria-label={`Add ${store.label} link`}
          title="Add link (Enter)"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Check className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
