import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronDown, CircleAlert, CircleCheck, Flag, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { hidesCostPrice } from "@/lib/cost-price";
import { SOURCE_OPTIONS } from "@/lib/discrepancy";
import { STORE_FILTER_OPTIONS } from "@/lib/inventory-filter-options";
import { getUserFriendlyError } from "@/lib/user-friendly-errors";
import api from "@/services/api";

const FIELD_OPTIONS = [
  { value: "sale_price", label: "Quote price", type: "number", current: (p) => p.sale_price },
  { value: "cost_price", label: "Minimum price", type: "number", current: (p) => p.cost_price },
  { value: "name", label: "Product name", type: "text", current: (p) => p.name },
  { value: "urls", label: "Price link", type: "text", current: (p) => p.urls?.[0]?.link ?? "No link saved" },
  { value: "source", label: "Source", type: "source", current: (p) => p.source },
];

const selectClass =
  "h-10 w-full appearance-none rounded-lg border border-input bg-background px-2.5 pr-8 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";

// "mdcomputers" -> "MD Computers"
function storeName(siteName) {
  return STORE_FILTER_OPTIONS.find((store) => store.value === siteName)?.label ?? siteName;
}

function fieldOptionsFor(product) {
  return FIELD_OPTIONS.filter((option) => option.value !== "cost_price" || !hidesCostPrice(product));
}

function newItem(product, field) {
  const option = FIELD_OPTIONS.find((item) => item.value === field);
  const current = option?.current(product);
  return { field, wrong: current == null ? "" : String(current), correct: "", remark: "" };
}

// items of a saved report, in the shape the form uses (keeps each item's _id)
function itemsFromReport(report) {
  return report.discrepancies.map((item) => ({
    _id: item._id,
    field: item.field,
    wrong: item.wrong == null ? "" : String(item.wrong),
    correct: item.correct == null ? "" : String(item.correct),
    remark: item.remark ?? "",
  }));
}

function firstUnusedField(product, items) {
  const used = items.map((item) => item.field);
  return fieldOptionsFor(product).find((option) => !used.includes(option.value))?.value;
}

function validateItems(items) {
  return items.map((item) => {
    const errors = {};
    const type = FIELD_OPTIONS.find((option) => option.value === item.field)?.type;
    if (!String(item.wrong).trim()) errors.wrong = "Enter the current value.";
    if (!String(item.correct).trim()) errors.correct = "Enter what it should be.";
    if (type === "number") {
      if (errors.wrong == null && !(Number(item.wrong) > 0)) errors.wrong = "Enter a price above 0.";
      if (errors.correct == null && !(Number(item.correct) > 0)) errors.correct = "Enter a price above 0.";
    }
    if (!errors.wrong && !errors.correct && String(item.wrong).trim() === String(item.correct).trim()) {
      errors.correct = "This is the same as the current value.";
    }
    return errors;
  });
}

function toPayloadItem(item) {
  const type = FIELD_OPTIONS.find((option) => option.value === item.field)?.type;
  const read = (value) => (type === "number" ? Number(value) : String(value).trim());
  return {
    ...(item._id ? { _id: item._id } : {}),
    field: item.field,
    wrong: read(item.wrong),
    correct: read(item.correct),
    remark: item.remark.trim(),
  };
}

// Without `report`: raise a new report on `product`.
// With `report` (still pending): edit it, then `onSaved` gets the updated report.
export function ReportIssueDialog({ product, productLabel = "product", report, onSaved }) {
  const isEditing = Boolean(report);
  const idPrefix = isEditing ? `edit-report-${report._id}` : `report-${product._id}`;
  const initialItems = () => (isEditing ? itemsFromReport(report) : [newItem(product, "sale_price")]);
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [itemErrors, setItemErrors] = useState([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const fieldOptions = fieldOptionsFor(product);
  const canAddItem = items.length < fieldOptions.length;

  function handleOpenChange(open) {
    if (!open && isSubmitting) return;
    setIsOpen(open);
    if (open) {
      // start fresh every time: from the product as it is now, or from the saved report
      setItems(initialItems());
      setItemErrors([]);
      setError("");
      setIsSent(false);
    }
  }

  function updateItem(index, changes) {
    setItems((current) => current.map((item, slot) => (slot === index ? { ...item, ...changes } : item)));
    setItemErrors((current) => current.map((errors, slot) => (slot === index ? {} : errors)));
    setError("");
  }

  function changeField(index, field) {
    // switching the field refills "current" from the product
    setItems((current) => current.map((item, slot) => (slot === index ? { ...newItem(product, field), remark: item.remark } : item)));
    setItemErrors((current) => current.map((errors, slot) => (slot === index ? {} : errors)));
    setError("");
  }

  function addItem() {
    setItems((current) => [...current, newItem(product, firstUnusedField(product, current))]);
  }

  function removeItem(index) {
    setItems((current) => current.filter((_, slot) => slot !== index));
    setItemErrors((current) => current.filter((_, slot) => slot !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const errors = validateItems(items);
    if (errors.some((itemError) => Object.keys(itemError).length)) {
      setItemErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing) {
        // the server replaces the whole list, so every item is sent
        const result = await api.patch(`/v1/discrepancy/mydiscrepancy/${report._id}`, {
          discrepancies: items.map(toPayloadItem),
        });
        setIsOpen(false);
        onSaved?.(result.data?.data?.data);
      } else {
        await api.post("/v1/discrepancy", {
          componentId: product._id,
          discrepancies: items.map(toPayloadItem),
        });
        setIsSent(true);
      }
    } catch (submitError) {
      setError(getUserFriendlyError(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      {isEditing ? (
        <Dialog.Trigger render={<Button type="button" variant="outline" size="sm" aria-label={`Edit report on ${product.name}`} />}>
          <Pencil aria-hidden="true" />
          Edit
        </Dialog.Trigger>
      ) : (
        <Dialog.Trigger
          render={(
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Report an issue with ${product.name}`}
              title="Report an issue"
            />
          )}
        >
          <Flag aria-hidden="true" />
        </Dialog.Trigger>
      )}

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold">{isEditing ? "Edit report" : "Report an issue"}</Dialog.Title>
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
              <p className="font-medium">Report sent</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Thanks. An admin will review it and correct this {productLabel} if needed.
              </p>
              <Dialog.Close render={<Button type="button" className="mt-2" />}>Done</Dialog.Close>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
                {items.map((item, index) => (
                  <IssueRow
                    key={index}
                    idPrefix={`${idPrefix}-${index}`}
                    number={index + 1}
                    item={item}
                    errors={itemErrors[index] ?? {}}
                    fieldOptions={fieldOptions}
                    links={product.urls ?? []}
                    usedFields={items.filter((_, slot) => slot !== index).map((other) => other.field)}
                    disabled={isSubmitting}
                    canRemove={items.length > 1}
                    onFieldChange={(field) => changeField(index, field)}
                    onChange={(changes) => updateItem(index, changes)}
                    onRemove={() => removeItem(index)}
                  />
                ))}

                {canAddItem && (
                  <Button type="button" variant="outline" size="sm" disabled={isSubmitting} onClick={addItem}>
                    <Plus aria-hidden="true" />
                    Add another issue
                  </Button>
                )}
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
                  {isSubmitting ? (isEditing ? "Saving..." : "Sending...") : (isEditing ? "Save changes" : "Send report")}
                </Button>
              </footer>
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function IssueRow({ idPrefix, number, item, errors, fieldOptions, links, usedFields, disabled, canRemove, onFieldChange, onChange, onRemove }) {
  const type = FIELD_OPTIONS.find((option) => option.value === item.field)?.type;

  return (
    <section className="space-y-3 rounded-lg border p-3 sm:p-4" aria-label={`Issue ${number}`}>
      <div className="flex items-end gap-2">
        <Field className="flex-1">
          <FieldLabel htmlFor={`${idPrefix}-field`}>What is wrong?</FieldLabel>
          <div className="relative">
            <select
              id={`${idPrefix}-field`}
              value={item.field}
              disabled={disabled}
              onChange={(event) => onFieldChange(event.target.value)}
              className={selectClass}
            >
              {fieldOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={usedFields.includes(option.value)}
                >
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          </div>
        </Field>
        {canRemove && (
          <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={onRemove} aria-label={`Remove issue ${number}`}>
            <Trash2 className="text-destructive" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {item.field === "urls" && links.length > 0 ? (
          // pick which saved link is wrong (one per store)
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-wrong`}>Current<span className="text-destructive" aria-hidden="true"> *</span></FieldLabel>
            <div className="relative">
              <select
                id={`${idPrefix}-wrong`}
                value={item.wrong}
                disabled={disabled}
                onChange={(event) => onChange({ wrong: event.target.value })}
                className={selectClass}
              >
                {links.map((url, index) => {
                  // number a store that appears more than once: "Vishal Peripherals 2"
                  const sameStore = links.filter((other) => other.siteName === url.siteName);
                  const number = sameStore.length > 1 ? ` ${sameStore.indexOf(url) + 1}` : "";
                  return <option key={index} value={url.link}>{storeName(url.siteName) + number}</option>;
                })}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
            <a href={item.wrong} target="_blank" rel="noreferrer" title={item.wrong} className="block truncate text-xs text-muted-foreground underline-offset-2 hover:underline">
              {item.wrong}
            </a>
          </Field>
        ) : (
          <ValueField
            id={`${idPrefix}-wrong`}
            label="Current"
            type={type === "number" ? "number" : "text"}
            value={item.wrong}
            error={errors.wrong}
            disabled={disabled}
            onChange={(wrong) => onChange({ wrong })}
          />
        )}
        {type === "source" ? (
          <Field data-invalid={errors.correct ? "true" : undefined}>
            <FieldLabel htmlFor={`${idPrefix}-correct`}>Should be<span className="text-destructive" aria-hidden="true"> *</span></FieldLabel>
            <div className="relative">
              <select
                id={`${idPrefix}-correct`}
                value={item.correct}
                disabled={disabled}
                aria-invalid={errors.correct ? true : undefined}
                aria-describedby={errors.correct ? `${idPrefix}-correct-error` : undefined}
                onChange={(event) => onChange({ correct: event.target.value })}
                className={selectClass}
              >
                <option value="" disabled>Choose a source</option>
                {SOURCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
            {errors.correct && <p id={`${idPrefix}-correct-error`} role="alert" className="text-xs text-destructive">{errors.correct}</p>}
          </Field>
        ) : (
          <ValueField
            id={`${idPrefix}-correct`}
            label="Should be"
            type={type === "number" ? "number" : "text"}
            value={item.correct}
            error={errors.correct}
            disabled={disabled}
            onChange={(correct) => onChange({ correct })}
          />
        )}
      </div>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-remark`}>Note <span className="font-normal text-muted-foreground">(optional)</span></FieldLabel>
        <textarea
          id={`${idPrefix}-remark`}
          rows={2}
          value={item.remark}
          disabled={disabled}
          placeholder="e.g. where you saw the right value"
          onChange={(event) => onChange({ remark: event.target.value })}
          className="w-full min-w-0 resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </Field>
    </section>
  );
}

function ValueField({ id, label, value, onChange, error, disabled, type, placeholder }) {
  const isPrice = type === "number";
  return (
    <Field data-invalid={error ? "true" : undefined}>
      <FieldLabel htmlFor={id}>{label}<span className="text-destructive" aria-hidden="true"> *</span></FieldLabel>
      <div className="relative">
        {isPrice && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>}
        <Input
          id={id}
          type={type}
          min={isPrice ? "1" : undefined}
          step={isPrice ? "1" : undefined}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`h-10 ${isPrice ? "pl-8" : ""}`}
        />
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
    </Field>
  );
}
