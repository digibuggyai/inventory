import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CircleAlert, LoaderCircle, Pencil, Plus, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AutocompleteField } from "@/components/forms/AutocompleteField";
import api from "../../services/api";
import {
  getFormErrors,
  getUserFriendlyError,
  USER_ERROR_CODES,
} from "../../lib/user-friendly-errors";
import {
  buildGpuPayload,
  buildGpuPatchPayload,
  emptyOptions,
  formOptionSources,
  getDiscountHint,
  getFieldOptions,
  getInitialValues,
  nameField,
  priceFields,
  specFields,
} from "./gpuFormConfig";
import { parseGpuName } from "./gpuNameParser";
import {
  FIELD_ORDER,
  fieldElementId,
  fieldLabel,
  validateGpuForm,
} from "./gpuFormValidation";
import { emptyLinks, getSavedLinks } from "./priceSources";
import { UrlReferenceFields } from "./UrlReferenceFields";
import { hidesCostPrice } from "@/lib/cost-price";

// Fields the product name can fill in, in display order.
const NAME_PARSED_FIELDS = [
  { name: "brand", label: "Brand" },
  { name: "chipset", label: "Chipset" },
  { name: "memory_size", label: "Memory size", format: (v) => `${v} GB` },
  { name: "memory_type", label: "Memory type" },
  { name: "edition", label: "Edition", optional: true },
];

// Fill specs from the product name. Only touches fields that are empty or that
// were filled from the name before, so anything typed by hand is kept.
function fillFromName(current, options, autoFilled) {
  const parsed = parseGpuName(current.name, options);
  const next = { ...current };
  for (const { name } of NAME_PARSED_FIELDS) {
    const wasAutoFilled = autoFilled[name] !== undefined && current[name] === autoFilled[name];
    if (current[name].trim() && !wasAutoFilled) continue;
    next[name] = parsed[name] ?? (wasAutoFilled ? "" : current[name]);
    if (parsed[name]) autoFilled[name] = parsed[name];
    else delete autoFilled[name];
  }
  return next;
}

// Add / edit a GPU in a centered dialog. (File name kept so imports don't change.)
export function GpuFormSheet({ mode = "create", gpu, onSubmit }) {
  const isEditing = mode === "edit";
  const [isOpen, setIsOpen] = useState(false);
  const [values, setValues] = useState(() => getInitialValues(gpu));
  const [links, setLinks] = useState(() => getSavedLinks(gpu));
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [options, setOptions] = useState(emptyOptions);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({}); // field -> message
  const autoFilledRef = useRef({}); // field -> value filled from the product name
  const originalValuesRef = useRef(getInitialValues(gpu));
  const originalLinksRef = useRef(getSavedLinks(gpu));
  const idPrefix = gpu?._id ?? "new-gpu";

  const loadOptions = useCallback(async (signal) => {
    setIsLoadingOptions(true);
    setOptionsError("");

    const results = await Promise.allSettled(
      formOptionSources.map((source) => api.get(source.endpoint, { signal })),
    );

    if (signal?.aborted) return;

    const loadedOptions = { ...emptyOptions };
    const failedSources = [];

    results.forEach((result, index) => {
      const source = formOptionSources[index];
      const items = result.status === "fulfilled" ? result.value.data?.data : null;

      if (!Array.isArray(items)) {
        failedSources.push(source.label);
        return;
      }

      if (source.field === "brand") {
        loadedOptions.brand = items
          .map((item) => ({ id: Number(item.id), name: item.brand ?? item.brandName }))
          .filter((brand) => Number.isFinite(brand.id) && brand.name != null)
          .map((brand) => ({ ...brand, name: String(brand.name) }));
        return;
      }

      loadedOptions[source.field] = items
        .map((item) => item[source.valueKey])
        .filter((value) => value !== undefined && value !== null)
        .map(String);
    });

    setOptions(loadedOptions);
    // A name typed or pasted before the options arrived can be read now
    setValues((current) =>
      current.name.trim() ? fillFromName(current, loadedOptions, autoFilledRef.current) : current,
    );

    if (failedSources.length) {
      setOptionsError(
        getUserFriendlyError({
          code: USER_ERROR_CODES.formOptionsUnavailable,
          fields: failedSources,
        }),
      );
    }

    setIsLoadingOptions(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const controller = new AbortController();
    loadOptions(controller.signal);

    return () => controller.abort();
  }, [isOpen, loadOptions]);

  // Editing a field clears its error (and the server's "links" error for any link).
  function clearFieldError(...fields) {
    setFieldErrors((current) => {
      if (!fields.some((f) => current[f])) return current;
      const next = { ...current };
      fields.forEach((f) => delete next[f]);
      return next;
    });
  }

  function updateValue(name, value) {
    setValues((currentValues) => ({ ...currentValues, [name]: value }));
    setError("");
    clearFieldError(name);
  }

  function updateName(value) {
    const next = fillFromName({ ...values, name: value }, options, autoFilledRef.current);
    setValues(next);
    setError("");
    // Clear errors of the name and of fields it just filled in
    clearFieldError(...Object.keys(next).filter((k) => next[k] !== values[k]));
  }

  function updateLink(index, value) {
    setLinks((currentLinks) =>
      currentLinks.map((link, i) => (i === index ? value : link)),
    );
    setError("");
    clearFieldError(`link_${index}`, "links");
  }

  // Show field errors, then move the cursor to the first problem.
  function showFieldErrors(errors) {
    setFieldErrors(errors);
    const first = FIELD_ORDER.find((f) => errors[f]);
    if (!first) return;
    requestAnimationFrame(() => {
      const element = document.getElementById(fieldElementId(first, idPrefix));
      element?.scrollIntoView({ block: "center", behavior: "smooth" });
      element?.focus({ preventScroll: true });
    });
  }

  function handleOpenChange(open) {
    if (!open && isSubmitting) return;
    setIsOpen(open);
    setError("");
    setFieldErrors({});
    autoFilledRef.current = {};

    if (open) {
      const originalValues = getInitialValues(gpu);
      const originalLinks = getSavedLinks(gpu);
      originalValuesRef.current = originalValues;
      originalLinksRef.current = originalLinks;
      setValues(originalValues);
      setLinks(originalLinks);
    } else if (!isEditing) {
      setValues(getInitialValues());
      setLinks(emptyLinks());
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    // Check everything first so all problems show at once
    const problems = validateGpuForm(values, links, options);
    if (Object.keys(problems).length) {
      showFieldErrors(problems);
      return;
    }
    setFieldErrors({});

    const payload = isEditing
      ? buildGpuPatchPayload(
          values,
          links,
          options,
          originalValuesRef.current,
          originalLinksRef.current,
        )
      : buildGpuPayload(values, links, options);
    if (!isEditing) delete payload.cost_price;

    if (isEditing && Object.keys(payload).length === 0) {
      setIsOpen(false);
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit(payload);
      autoFilledRef.current = {};
      setValues(getInitialValues());
      setLinks(emptyLinks());
      setIsOpen(false);
    } catch (submitError) {
      // Point server errors at the fields they are about, when we can tell
      const { message, fieldErrors: serverFieldErrors } = getFormErrors(submitError);
      setError(message);
      if (Object.keys(serverFieldErrors).length) showFieldErrors(serverFieldErrors);
    } finally {
      setIsSubmitting(false);
    }
  }

  const discount = getDiscountHint(values.mrp_price, values.sale_price);
  const fieldProps = { options, isLoadingOptions, disabled: isSubmitting };

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Trigger
        render={
          <Button
            type="button"
            variant={isEditing ? "ghost" : "outline"}
            size={isEditing ? "icon-sm" : "default"}
            aria-label={isEditing ? `Edit ${gpu?.name ?? "GPU"}` : undefined}
          />
        }
      >
        {isEditing ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {!isEditing && "Add GPU"}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 sm:px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">
                {isEditing ? "Edit GPU" : "Add a GPU"}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">
                {isEditing
                  ? "Update the details and save your changes."
                  : "Paste the product name first. Brand, chipset and memory fill in from it."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close" />}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 sm:px-6 py-5">
              {optionsError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  <span>{optionsError}</span>
                  <Button type="button" variant="outline" size="sm" onClick={() => loadOptions()}>
                    Retry
                  </Button>
                </div>
              )}

              <section>
                <GpuFormField
                  field={nameField}
                  value={values.name}
                  onChange={updateName}
                  error={fieldErrors.name}
                  autoFocus={!isEditing}
                  {...fieldProps}
                />
                <NameDetection values={values} options={options} />
              </section>

              <FormSection title="Card details">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {specFields.map((field) => (
                    <GpuFormField
                      key={field.name}
                      field={field}
                      value={values[field.name]}
                      onChange={(value) => updateValue(field.name, value)}
                      error={fieldErrors[field.name]}
                      {...fieldProps}
                    />
                  ))}
                </div>
              </FormSection>

              <FormSection title="Pricing">
                <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${isEditing && !hidesCostPrice(gpu) ? "lg:grid-cols-3" : ""}`}>
                  {priceFields.filter((field) => field.name !== "cost_price" || (isEditing && !hidesCostPrice(gpu))).map((field) => (
                    <GpuFormField
                      key={field.name}
                      field={field}
                      value={values[field.name]}
                      onChange={(value) => updateValue(field.name, value)}
                      error={fieldErrors[field.name]}
                      {...fieldProps}
                    />
                  ))}
                </div>
                {discount && !fieldErrors.sale_price && !fieldErrors.mrp_price && (
                  <p
                    className={`mt-2 text-xs ${
                      discount.tone === "error" ? "text-destructive" : "text-muted-foreground"
                    }`}
                    aria-live="polite"
                  >
                    {discount.text}
                  </p>
                )}
              </FormSection>

              <FormSection title="Price links" hint="Optional · MD, Modx, Vishal, Amazon or Computech">
                <UrlReferenceFields
                  links={links}
                  idPrefix={idPrefix}
                  disabled={isSubmitting}
                  onChange={updateLink}
                  errors={links.map((_, i) => fieldErrors[`link_${i}`])}
                  sectionError={fieldErrors.links}
                />
              </FormSection>
            </div>

            {error && (
              <div
                role="alert"
                className="mx-6 mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-4 sm:px-6 py-3">
              <FieldErrorSummary
                fieldErrors={fieldErrors}
                onJump={(field) => {
                  const element = document.getElementById(fieldElementId(field, idPrefix));
                  element?.scrollIntoView({ block: "center", behavior: "smooth" });
                  element?.focus({ preventScroll: true });
                }}
              />
              <div className="ml-auto flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => handleOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || isLoadingOptions || Boolean(optionsError)}
                >
                  {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  {isSubmitting ? "Saving..." : isEditing ? "Save changes" : "Add GPU"}
                </Button>
              </div>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// "Detected from name: MSI · RTX 5060 TI · 8 GB · GDDR7" plus what still needs picking.
function NameDetection({ values, options }) {
  const parsed = useMemo(() => parseGpuName(values.name, options), [values.name, options]);
  if (!values.name.trim()) return null;

  const detected = NAME_PARSED_FIELDS.filter(
    (f) => parsed[f.name] && values[f.name] === parsed[f.name],
  );
  const missing = NAME_PARSED_FIELDS.filter((f) => !f.optional && !values[f.name].trim());

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs" aria-live="polite">
      {detected.length > 0 && (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-muted-foreground">
          <Sparkles className="size-3.5 text-emerald-600" aria-hidden="true" />
          Filled from name:
          {detected.map((f) => (
            <span
              key={f.name}
              title={f.label}
              className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400"
            >
              {f.format ? f.format(values[f.name]) : values[f.name]}
            </span>
          ))}
        </span>
      )}
      {missing.length > 0 && (
        <span className="text-muted-foreground">
          Pick below: {missing.map((f) => f.label.toLowerCase()).join(", ")}
        </span>
      )}
    </div>
  );
}

function FormSection({ title, hint, children }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function RequiredMark() {
  return (
    <>
      <span className="text-destructive" aria-hidden="true">*</span>
      <span className="sr-only"> required</span>
    </>
  );
}

// Footer: "Fix 3 fields: Brand · Quote price · Link 2" — each name jumps to its field.
function FieldErrorSummary({ fieldErrors, onJump }) {
  const fields = FIELD_ORDER.filter((field) => fieldErrors[field]);
  if (fields.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        <span className="text-destructive">*</span> Required
      </p>
    );
  }
  return (
    <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-destructive" role="status">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      <span className="font-medium">
        Fix {fields.length} {fields.length === 1 ? "field" : "fields"}:
      </span>
      {fields.map((field, index) => (
        <span key={field} className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onJump(field)}
            className="underline decoration-destructive/40 underline-offset-2 hover:decoration-destructive"
          >
            {fieldLabel(field)}
          </button>
          {index < fields.length - 1 && <span aria-hidden="true">·</span>}
        </span>
      ))}
    </p>
  );
}

function GpuFormField({ field, value, options, isLoadingOptions, disabled, autoFocus, error, onChange }) {
  const id = `gpu-${field.name}`;
  const errorId = `${id}-error`;
  const isAutocomplete = field.type === "autocomplete";
  const fieldOptions = getFieldOptions(field, options);
  const isOptionLoading = field.optionsKey && isLoadingOptions;
  const adornment = field.prefix ?? field.suffix;
  const invalidProps = error
    ? { "aria-invalid": true, "aria-describedby": errorId }
    : {};

  return (
    <Field data-invalid={error ? "true" : undefined}>
      <FieldLabel htmlFor={id}>
        {field.label}
        {field.required && <RequiredMark />}
      </FieldLabel>
      <div className="relative">
        {isAutocomplete ? (
          <AutocompleteField
            id={id}
            name={field.name}
            value={value}
            options={fieldOptions}
            placeholder={isOptionLoading ? "Loading..." : field.placeholder}
            inputMode={field.inputMode}
            required={field.required}
            disabled={disabled || isOptionLoading || fieldOptions.length === 0}
            onChange={onChange}
            {...invalidProps}
          />
        ) : (
          <Input
            id={id}
            name={field.name}
            type={field.type ?? "text"}
            inputMode={field.type === "number" ? "numeric" : undefined}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={field.placeholder}
            min={field.min}
            step={field.step}
            required={field.required}
            disabled={disabled}
            autoFocus={autoFocus}
            {...invalidProps}
            className={`h-10 ${field.prefix ? "pl-7" : ""} ${
              field.type === "number"
                ? "tabular-nums [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                : ""
            }`}
          />
        )}
        {adornment && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm text-muted-foreground ${
              field.prefix ? "left-3" : "right-3"
            }`}
          >
            {adornment}
          </span>
        )}
      </div>
      {error && <FieldError id={errorId} className="text-xs">{error}</FieldError>}
    </Field>
  );
}
