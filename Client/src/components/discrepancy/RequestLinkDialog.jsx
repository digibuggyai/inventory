import { useId, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CircleAlert, CircleCheck, LoaderCircle, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PRICE_SOURCES, PRICE_SOURCE_NAMES, detectPriceSource } from "@/feature/gpu-inventory/priceSources";
import { MissingStoreBadge, StoreBadge } from "@/feature/gpu-inventory/StoreBadge";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import api from "@/services/api";

// Stores this product has no link for yet
function missingStores(product) {
  const saved = new Set((product?.urls ?? []).map((url) => url?.siteName));
  return PRICE_SOURCES.filter((source) => !saved.has(source.siteName));
}

// User asks the admin to add a missing store's link to a product (an "add_url" report).
// With `store`: the trigger is a placeholder row for that store, lined up with the price rows.
// Without `store`: one "Add link" button that accepts a link from any missing store.
export function RequestLinkDialog({ product, store }) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [link, setLink] = useState("");
  const [remark, setRemark] = useState("");
  const [linkError, setLinkError] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const missing = missingStores(product);
  const source = detectPriceSource(link);

  function handleOpenChange(open) {
    if (!open && isSubmitting) return;
    setIsOpen(open);
    if (open) {
      setLink("");
      setRemark("");
      setLinkError("");
      setError("");
      setIsSent(false);
    }
  }

  function checkLink(value) {
    if (!value.trim()) return "Paste a product link.";
    const store = detectPriceSource(value);
    if (!store) return `Not an ${PRICE_SOURCE_NAMES} product link.`;
    if (!missing.some((item) => item.siteName === store.siteName)) {
      return `This product already has a link from ${store.label}.`;
    }
    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const problem = checkLink(link);
    if (problem) {
      setLinkError(problem);
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post("/v1/discrepancy", {
        componentId: product._id,
        discrepancies: [{ field: "add_url", correct: link.trim(), remark: remark.trim() }],
      });
      setIsSent(true);
    } catch (submitError) {
      setError(getUserFriendlyError(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (store ? !missing.some((item) => item.siteName === store.siteName) : missing.length === 0) {
    return null;
  }
  const storeName = store?.label ?? "store";

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      {store ? (
        <Dialog.Trigger
          render={(
            <button
              type="button"
              aria-label={`Request a ${store.label} link for ${product.name}`}
              title={`Ask an admin to add a ${store.label} link`}
              className="group -mx-1 grid grid-cols-[3.5rem_5.5rem] items-center gap-x-1 rounded px-1 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          )}
        >
          <MissingStoreBadge source={store} />
          <span className="text-right text-xs font-medium text-muted-foreground group-hover:text-foreground">
            Add link
          </span>
        </Dialog.Trigger>
      ) : (
        <Dialog.Trigger
          render={(
            <button
              type="button"
              aria-label={`Request a store link for ${product.name}`}
              title={`Ask an admin to add a ${missing.map((item) => item.label).join(", ")} link`}
              className="-mx-1 inline-flex items-center gap-0.5 rounded px-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          )}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add link
        </Dialog.Trigger>
      )}

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold">Add a {storeName} link</Dialog.Title>
              <Dialog.Description className="mt-0.5 truncate text-sm text-muted-foreground">
                {product.name}
              </Dialog.Description>
            </div>
            <Dialog.Close render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close" />} disabled={isSubmitting}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          {isSent ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <CircleCheck className="size-10 text-emerald-600" aria-hidden="true" />
              <p className="font-medium">Request sent</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                An admin will review it and add the link. You can track it in My reports.
              </p>
              <Dialog.Close render={<Button type="button" className="mt-2" />}>Done</Dialog.Close>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
                <p className="text-sm text-muted-foreground">
                  Paste this product’s page from {store?.label ?? missing.map((item) => item.label).join(", ").replace(/, ([^,]*)$/, " or $1")}. An admin checks it before it’s added.
                </p>

                <Field data-invalid={linkError ? "true" : undefined}>
                  <FieldLabel htmlFor={`${id}-link`}>
                    Link <span className="text-destructive" aria-hidden="true">*</span>
                    {source && !linkError && <StoreBadge source={source} className="ml-auto" />}
                  </FieldLabel>
                  <Input
                    id={`${id}-link`}
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    required
                    value={link}
                    placeholder={store ? `Paste ${store.label} link` : "Paste a product link"}
                    disabled={isSubmitting}
                    onChange={(event) => {
                      setLink(event.target.value);
                      setLinkError("");
                      setError("");
                    }}
                    aria-invalid={linkError ? true : undefined}
                    aria-describedby={linkError ? `${id}-link-error` : undefined}
                    className="h-10"
                  />
                  {linkError && (
                    <p id={`${id}-link-error`} className="text-sm text-destructive">{linkError}</p>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor={`${id}-remark`}>
                    Note <span className="font-normal text-muted-foreground">(optional)</span>
                  </FieldLabel>
                  <textarea
                    id={`${id}-remark`}
                    rows={2}
                    value={remark}
                    disabled={isSubmitting}
                    onChange={(event) => setRemark(event.target.value)}
                    placeholder="Anything the admin should know"
                    className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm"
                  />
                </Field>
              </div>

              {error && (
                <div role="alert" className="mx-4 mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive sm:mx-6">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{error}</p>
                </div>
              )}

              <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/30 px-4 py-3 sm:px-6">
                <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => handleOpenChange(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  {isSubmitting ? "Sending..." : "Send request"}
                </Button>
              </footer>
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
