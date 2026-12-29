import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CircleAlert, LoaderCircle, Pencil, Plus, X } from "lucide-react";

import { AutocompleteField } from "@/components/forms/AutocompleteField";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import api from "../../services/api";
import { getFormErrors, getUserFriendlyError, USER_ERROR_CODES } from "../../lib/user-friendly-errors";
import { UrlReferenceFields } from "../gpu-inventory/UrlReferenceFields";
import {
  buildProcessorPatchPayload,
  buildProcessorPayload,
  getInitialProcessorLinks,
  getInitialProcessorValues,
} from "./processorFormConfig";
import { firstProcessorFormError, validateProcessorForm } from "./processorFormValidation";
import { hidesCostPrice } from "@/lib/cost-price";

function listFromResponse(response) {
  const body = response?.data ?? {};
  return [body.data, body.data?.data, body.data?.items, body.items]
    .find(Array.isArray) ?? null;
}

function brandListFrom(response) {
  const items = listFromResponse(response);
  if (!items) return null;
  return items
    .map((item) => ({ id: Number(item.id), name: item.brand ?? item.brandName ?? item.name }))
    .filter((brand) => Number.isFinite(brand.id) && brand.name != null)
    .map((brand) => ({ ...brand, name: String(brand.name) }));
}

function includeCurrentOption(options, current, key) {
  if (!current || options.some((option) => String(option[key]) === String(current[key]))) return options;
  return [...options, current];
}

export function ProcessorFormSheet({ mode = "create", processor, onSubmit }) {
  const isEditing = mode === "edit";
  const idPrefix = processor?._id ?? "new-processor";
  const [isOpen, setIsOpen] = useState(false);
  const [values, setValues] = useState(() => getInitialProcessorValues(processor));
  const [links, setLinks] = useState(() => getInitialProcessorLinks(processor));
  const [brands, setBrands] = useState([]);
  const [sockets, setSockets] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const originalValuesRef = useRef(getInitialProcessorValues(processor));
  const originalLinksRef = useRef(getInitialProcessorLinks(processor));

  const loadOptions = useCallback(async (signal) => {
    setIsLoadingOptions(true);
    setOptionsError("");
    try {
      const [brandResult, socketResult] = await Promise.all([
        api.get("/v1/formdata/brands", { signal }),
        api.get("/v1/formdata/sockets", { signal }),
      ]);
      if (signal?.aborted) return;
      const nextBrands = brandListFrom(brandResult);
      const nextSockets = listFromResponse(socketResult);
      if (!nextBrands || !nextSockets) throw new Error("The server did not return all processor form options.");
      setBrands(nextBrands);
      setSockets(nextSockets);
    } catch (loadError) {
      if (!signal?.aborted) {
        setOptionsError(loadError?.response
          ? getUserFriendlyError(loadError)
          : getUserFriendlyError({ code: USER_ERROR_CODES.formOptionsUnavailable, fields: ["brands", "sockets"] }));
      }
    } finally {
      if (!signal?.aborted) setIsLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadOptions(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [isOpen, loadOptions]);

  function updateValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setError("");
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateLink(index, value) {
    setLinks((current) => current.map((link, slot) => slot === index ? value : link));
    setError("");
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[`link_${index}`];
      delete next.links;
      return next;
    });
  }

  function handleOpenChange(open) {
    if (!open && isSubmitting) return;
    setIsOpen(open);
    setError("");
    setFieldErrors({});
    if (open) {
      const initialValues = getInitialProcessorValues(processor);
      const initialLinks = getInitialProcessorLinks(processor);
      originalValuesRef.current = initialValues;
      originalLinksRef.current = initialLinks;
      setValues(initialValues);
      setLinks(initialLinks);
    } else if (!isEditing) {
      setValues(getInitialProcessorValues());
      setLinks(getInitialProcessorLinks());
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const validationErrors = validateProcessorForm(values, links, brands, sockets);
    if (Object.keys(validationErrors).length) {
      setFieldErrors(validationErrors);
      const firstField = firstProcessorFormError(validationErrors);
      requestAnimationFrame(() => {
        const elementId = firstField?.startsWith("link_")
          ? `${idPrefix}-link-${firstField.slice(5)}`
          : `${idPrefix}-${firstField}`;
        const element = document.getElementById(elementId);
        element?.scrollIntoView({ block: "center", behavior: "smooth" });
        element?.focus({ preventScroll: true });
      });
      return;
    }

    setFieldErrors({});
    let payload;
    try {
      payload = isEditing
        ? buildProcessorPatchPayload(values, links, brands, sockets, originalValuesRef.current, originalLinksRef.current)
        : buildProcessorPayload(values, links, brands, sockets);
    } catch (payloadError) {
      setError(payloadError.message);
      return;
    }
    if (!isEditing) delete payload.cost_price;
    if (isEditing && Object.keys(payload).length === 0) {
      setIsOpen(false);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
      setIsOpen(false);
      if (!isEditing) {
        setValues(getInitialProcessorValues());
        setLinks(getInitialProcessorLinks());
      }
    } catch (submitError) {
      const result = getFormErrors(submitError);
      setError(result.message);
      const serverData = submitError?.response?.data;
      const serverCode = serverData?.error?.code ?? serverData?.code ?? submitError?.code;
      const serverMessage = [serverData?.message, serverData?.error?.message, serverData?.error]
        .filter((value) => typeof value === "string").join(" ");
      if (serverCode === 11000 || /duplicate key|unique_id/i.test(serverMessage)) {
        setFieldErrors({
          ...result.fieldErrors,
          ...Object.fromEntries(["brand", "name", "modelId", "socket"].map(
            (field) => [field, "Part of an existing processor product."],
          )),
        });
      } else if (Object.keys(result.fieldErrors).length) {
        setFieldErrors(result.fieldErrors);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentSocket = processor?.socket;
  const availableSockets = includeCurrentOption(sockets, currentSocket, "socket_id");
  const currentBrand = typeof processor?.brand === "object" ? processor.brand : null;
  const availableBrands = currentBrand
    ? includeCurrentOption(brands, { id: currentBrand.id, name: currentBrand.name }, "id")
    : brands;
  const disabled = isSubmitting || isLoadingOptions;

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Trigger render={<Button type="button" variant={isEditing ? "ghost" : "outline"} size={isEditing ? "icon-sm" : "default"} aria-label={isEditing ? `Edit ${processor?.name ?? "processor"}` : undefined} />}>
        {isEditing ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {!isEditing && "Add Processor"}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 sm:px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{isEditing ? "Edit Processor" : "Add Processor"}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">
                {isEditing ? "Update the product details and save your changes." : "Enter processor details, pricing, and optional store links."}
              </Dialog.Description>
            </div>
            <Dialog.Close render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close" />} disabled={isSubmitting}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 sm:px-6 py-5">
              {optionsError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <span>{optionsError}</span>
                  <Button type="button" variant="outline" size="sm" onClick={() => loadOptions()}>Retry</Button>
                </div>
              )}

              <section className="space-y-4">
                <ProcessorInputField
                  id={`${idPrefix}-name`}
                  label="Product name"
                  value={values.name}
                  placeholder="e.g. Intel Core i5-14600K Processor"
                  error={fieldErrors.name}
                  disabled={isSubmitting}
                  onChange={(value) => updateValue("name", value)}
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field data-invalid={fieldErrors.brand ? "true" : undefined}>
                    <FieldLabel htmlFor={`${idPrefix}-brand`}>Brand<span className="text-destructive" aria-hidden="true"> *</span></FieldLabel>
                    <AutocompleteField
                      id={`${idPrefix}-brand`}
                      name="brand"
                      value={values.brand}
                      options={availableBrands.map((brand) => brand.name)}
                      placeholder={isLoadingOptions ? "Loading brands..." : "Choose a brand"}
                      required
                      disabled={disabled || availableBrands.length === 0}
                      aria-invalid={fieldErrors.brand ? true : undefined}
                      aria-describedby={fieldErrors.brand ? `${idPrefix}-brand-error` : undefined}
                      onChange={(value) => updateValue("brand", value)}
                    />
                    {fieldErrors.brand && <p id={`${idPrefix}-brand-error`} role="alert" className="text-xs text-destructive">{fieldErrors.brand}</p>}
                  </Field>
                  <ProcessorInputField
                    id={`${idPrefix}-modelId`}
                    label="Model ID"
                    value={values.modelId}
                    placeholder="e.g. BX8071514600K"
                    error={fieldErrors.modelId}
                    disabled={isSubmitting}
                    onChange={(value) => updateValue("modelId", value)}
                  />
                  <ProcessorSelectField
                    id={`${idPrefix}-socket`}
                    label="Socket"
                    value={values.socket}
                    options={availableSockets.map((socket) => ({ value: String(socket.socket_id), label: socket.socketName }))}
                    placeholder={isLoadingOptions ? "Loading sockets..." : "Choose a socket"}
                    error={fieldErrors.socket}
                    disabled={disabled}
                    onChange={(value) => updateValue("socket", value)}
                  />
                  <ProcessorInputField
                    id={`${idPrefix}-cpu`}
                    label="CPU"
                    value={values.cpu}
                    placeholder="e.g. intel core i5-14600k"
                    error={fieldErrors.cpu}
                    disabled={isSubmitting}
                    onChange={(value) => updateValue("cpu", value)}
                  />
                </div>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold">Performance</h3>
                <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
                  <ProcessorInputField id={`${idPrefix}-core_count`} label="Cores" value={values.core_count} type="number" min="1" step="1" placeholder="14" error={fieldErrors.core_count} disabled={isSubmitting} onChange={(value) => updateValue("core_count", value)} />
                  <ProcessorInputField id={`${idPrefix}-thread_count`} label="Threads" value={values.thread_count} type="number" min="1" step="1" placeholder="20" error={fieldErrors.thread_count} disabled={isSubmitting} onChange={(value) => updateValue("thread_count", value)} />
                  <ProcessorInputField id={`${idPrefix}-single_core_score`} label="Single-core score" value={values.single_core_score} type="number" min="1" step="1" placeholder="2505" error={fieldErrors.single_core_score} disabled={isSubmitting} onChange={(value) => updateValue("single_core_score", value)} />
                  <ProcessorInputField id={`${idPrefix}-multi_core_score`} label="Multi-core score" value={values.multi_core_score} type="number" min="1" step="1" placeholder="16963" error={fieldErrors.multi_core_score} disabled={isSubmitting} onChange={(value) => updateValue("multi_core_score", value)} />
                </div>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold">Pricing</h3>
                <div className={`grid grid-cols-1 gap-4 ${isEditing ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  <ProcessorInputField id={`${idPrefix}-mrp_price`} label="MRP" value={values.mrp_price} type="number" min="1" step="1" prefix="₹" placeholder="5999" error={fieldErrors.mrp_price} disabled={isSubmitting} onChange={(value) => updateValue("mrp_price", value)} />
                  <ProcessorInputField id={`${idPrefix}-sale_price`} label="Quote price" value={values.sale_price} type="number" min="1" step="1" prefix="₹" placeholder="4999" error={fieldErrors.sale_price} disabled={isSubmitting} onChange={(value) => updateValue("sale_price", value)} />
                  {isEditing && !hidesCostPrice(processor) && <ProcessorInputField id={`${idPrefix}-cost_price`} label="Minimum price" required={false} value={values.cost_price} type="number" min="1" step="1" prefix="₹" placeholder="Optional" error={fieldErrors.cost_price} disabled={isSubmitting} onChange={(value) => updateValue("cost_price", value)} />}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Quote price must be no higher than MRP.</p>
              </section>

              <section>
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-semibold">Price links</h3>
                  <p className="text-xs text-muted-foreground">Optional · MD, Modx, Vishal, Amazon or Computech</p>
                </div>
                <UrlReferenceFields links={links} idPrefix={idPrefix} disabled={isSubmitting} onChange={updateLink} errors={links.map((_, index) => fieldErrors[`link_${index}`])} sectionError={fieldErrors.links} />
              </section>
            </div>

            {error && <div role="alert" className="mx-6 mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>{error}</p></div>}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-4 sm:px-6 py-3">
              <p className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required</p>
              <div className="ml-auto flex gap-2">
                <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => handleOpenChange(false)}>Cancel</Button>
                <Button type="submit" disabled={disabled || Boolean(optionsError)}>
                  {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  {isSubmitting ? "Saving..." : isEditing ? "Save changes" : "Add Processor"}
                </Button>
              </div>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ProcessorInputField({ id, label, value, onChange, error, prefix, disabled, required = true, ...inputProps }) {
  return (
    <Field data-invalid={error ? "true" : undefined}>
      <FieldLabel htmlFor={id}>{label}{required && <span className="text-destructive" aria-hidden="true"> *</span>}</FieldLabel>
      <div className="relative">
        {prefix && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{prefix}</span>}
        <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} required={required} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className={`h-10 ${prefix ? "pl-8" : ""}`} {...inputProps} />
      </div>
      {error && <p id={`${id}-error`} className="text-xs text-destructive" role="alert">{error}</p>}
    </Field>
  );
}

function ProcessorSelectField({ id, label, value, onChange, options, placeholder, error, disabled }) {
  return (
    <Field data-invalid={error ? "true" : undefined}>
      <FieldLabel htmlFor={id}>{label}<span className="text-destructive" aria-hidden="true"> *</span></FieldLabel>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} required aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error && <p id={`${id}-error`} className="text-xs text-destructive" role="alert">{error}</p>}
    </Field>
  );
}
