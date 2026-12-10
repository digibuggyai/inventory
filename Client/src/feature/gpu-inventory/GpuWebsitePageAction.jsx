import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ExternalLink, FilePlus, LoaderCircle, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getUserFriendlyError } from "../../lib/user-friendly-errors";

const pageSources = [
  { value: "digibuggy", label: "DigiBuggy" },
  { value: "avs", label: "AVS" },
];

export function GpuWebsitePageAction({ gpu, onOpenOrCreate, readOnly = false }) {
  const hasWebsitePage = Boolean(gpu.isWebsitePage || gpu.individualPageLink);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [source, setSource] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [error, setError] = useState("");

  async function openPage({ createPayload } = {}) {
    setError("");

    const pageWindow = window.open("about:blank", "_blank");
    if (!pageWindow) {
      setError("Allow pop-ups to open the website page.");
      return false;
    }
    pageWindow.opener = null;

    setIsCreating(true);
    try {
      const link = gpu.individualPageLink || await onOpenOrCreate(
        gpu._id,
        hasWebsitePage,
        createPayload,
      );

      if (!link) {
        throw new Error("The website page link could not be loaded. Click again to retry.");
      }

      if (!pageWindow.closed) pageWindow.location.replace(link);
      return true;
    } catch (pageError) {
      if (!pageWindow.closed) pageWindow.close();
      setError(getUserFriendlyError(pageError));
      return false;
    } finally {
      setIsCreating(false);
    }
  }

  function handleAction() {
    setError("");
    if (hasWebsitePage) {
      openPage();
      return;
    }

    setSource(pageSources.some((option) => option.value === gpu.source) ? gpu.source : "");
    setCostPrice("");
    setIsDialogOpen(true);
  }

  async function handleCreatePage(event) {
    event.preventDefault();
    setError("");

    if (!pageSources.some((option) => option.value === source)) {
      setError("Choose AVS or DigiBuggy as the source.");
      return;
    }

    const parsedCostPrice = Number(costPrice);
    if (
      !costPrice.trim() ||
      !Number.isFinite(parsedCostPrice) ||
      parsedCostPrice <= 0
    ) {
      setError("Enter a minimum price greater than ₹0.");
      return;
    }

    const succeeded = await openPage({
      createPayload: { source, cost_price: parsedCostPrice },
    });
    if (succeeded) setIsDialogOpen(false);
  }

  if (readOnly && !hasWebsitePage) return null;

  return (
    <Dialog.Root
      open={isDialogOpen}
      onOpenChange={(open) => {
        if (!isCreating) {
          setIsDialogOpen(open);
          if (!open) setError("");
        }
      }}
    >
      <div className="flex flex-col items-center gap-1">
        <Button
          type="button"
          size="icon-sm"
          variant={hasWebsitePage ? "secondary" : "outline"}
          disabled={isCreating}
          onClick={handleAction}
          aria-label={
            hasWebsitePage
              ? `Open website page for ${gpu.name}`
              : `Create website page for ${gpu.name}`
          }
          title={hasWebsitePage ? "Open website page" : "Create website page"}
        >
          {isCreating ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : hasWebsitePage ? (
            <ExternalLink aria-hidden="true" />
          ) : (
            <FilePlus aria-hidden="true" />
          )}
        </Button>
        {!isDialogOpen && error && (
          <p role="alert" className="max-w-40 whitespace-normal text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-popover p-6 text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">Create website page</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                Choose where this product is sourced and enter its minimum price.
              </Dialog.Description>
            </div>
            <Dialog.Close render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close" />} disabled={isCreating}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          <form onSubmit={handleCreatePage} className="mt-5 space-y-4">
            <Field>
              <FieldLabel htmlFor={`create-page-source-${gpu._id}`}>
                Source<span className="text-destructive" aria-hidden="true"> *</span>
              </FieldLabel>
              <select
                id={`create-page-source-${gpu._id}`}
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setError("");
                }}
                disabled={isCreating}
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">Choose a source</option>
                {pageSources.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </Field>

            <Field>
              <FieldLabel htmlFor={`create-page-cost-${gpu._id}`}>
                Minimum price<span className="text-destructive" aria-hidden="true"> *</span>
              </FieldLabel>
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <Input
                  id={`create-page-cost-${gpu._id}`}
                  type="number"
                  min="1"
                  step="1"
                  value={costPrice}
                  onChange={(event) => {
                    setCostPrice(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter minimum price"
                  required
                  disabled={isCreating}
                  className="h-10 pl-8"
                />
              </div>
            </Field>

            {error && (
              <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <footer className="flex justify-end gap-2 pt-1">
              <Dialog.Close render={<Button type="button" variant="outline" disabled={isCreating} />}>
                Cancel
              </Dialog.Close>
              <Button type="submit" disabled={isCreating || !source || !costPrice.trim()}>
                {isCreating && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                {isCreating ? "Creating page..." : "Create and open page"}
              </Button>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
