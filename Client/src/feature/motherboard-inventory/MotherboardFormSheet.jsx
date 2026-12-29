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
  buildMotherboardPatchPayload,
  buildMotherboardPayload,
  getInitialMotherboardLinks,
  getInitialMotherboardValues,
} from "./motherboardFormConfig";
import { firstMotherboardFormError, validateMotherboardForm } from "./motherboardFormValidation";
import { hidesCostPrice } from "@/lib/cost-price";

function listFromResponse(response) {
  const body = response?.data ?? {};
  const candidates = [body.data, body.data?.data, body.data?.items, body.items];
  return candidates.find(Array.isArray) ?? null;
}

function brandListFrom(response) {
  const items = listFromResponse(response);
  if (!items) return null;
  return items
    .map((item) => ({ id: Number(item.id), name: item.brand ?? item.brandName ?? item.name }))
    .filter((brand) => Number.isFinite(brand.id) && brand.name != null)
    .map((brand) => ({ ...brand, name: String(brand.name) }));
}

function uniqueById(options, currentOption, key) {
  if (!currentOption || options.some((option) => String(option[key]) === String(currentOption[key]))) {
    return options;
  }
  return [...options, currentOption];
}

export function MotherboardFormSheet({ mode = "create", motherboard, onSubmit }) {
  const isEditing = mode === "edit";
  const idPrefix = motherboard?._id ?? "new-motherboard";
  const [isOpen, setIsOpen] = useState(false);
  const [values, setValues] = useState(() => getInitialMotherboardValues(motherboard));
  const [links, setLinks] = useState(() => getInitialMotherboardLinks(motherboard));
  const [brands, setBrands] = useState([]);
  const [sockets, setSockets] = useState([]);
  const [ramTypes, setRamTypes] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const originalValuesRef = useRef(getInitialMotherboardValues(motherboard));
  const originalLinksRef = useRef(getInitialMotherboardLinks(motherboard));

  const loadOptions = useCallback(async (signal) => {
    setIsLoadingOptions(true);
    setOptionsError("");
    try {
      const [brandResult, socketResult, ramTypeResult] = await Promise.all([
        api.get("/v1/formdata/brands", { signal }),
        api.get("/v1/formdata/sockets", { signal }),
        api.get("/v1/formdata/ramTypes", { signal }),
      ]);
      if (signal?.aborted) return;
      const nextBrands = brandListFrom(brandResult);
      const nextSockets = listFromResponse(socketResult);
      const nextRamTypes = listFromResponse(ramTypeResult);
      if (!nextBrands || !nextSockets || !nextRamTypes) {
        throw new Error("The server did not return all motherboard form options.");
      }
      setBrands(nextBrands);
      setSockets(nextSockets);
      setRamTypes(nextRamTypes);
    } catch (loadError) {
      if (!signal?.aborted) {
        setOptionsError(loadError?.response
          ? getUserFriendlyError(loadError)
          : getUserFriendlyError({ code: USER_ERROR_CODES.formOptionsUnavailable, fields: ["brands", "sockets", "RAM types"] }));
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
      const initialValues = getInitialMotherboardValues(motherboard);
      const initialLinks = getInitialMotherboardLinks(motherboard);
      originalValuesRef.current = initialValues;
      originalLinksRef.current = initialLinks;
      setValues(initialValues);
      setLinks(initialLinks);
    } else if (!isEditing) {
      setValues(getInitialMotherboardValues());
      setLinks(getInitialMotherboardLinks());
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const validationErrors = validateMotherboardForm(values, links, brands, sockets, ramTypes);
    if (Object.keys(validationErrors).length) {
      setFieldErrors(validationErrors);
      const firstField = firstMotherboardFormError(validationErrors);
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
        ? buildMotherboardPatchPayload(
            values, links, brands, sockets, ramTypes,
            originalValuesRef.current, originalLinksRef.current,
          )
        : buildMotherboardPayload(values, links, brands, sockets, ramTypes);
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
        setValues(getInitialMotherboardValues());
        setLinks(getInitialMotherboardLinks());
      }
    } catch (submitError) {
      const result = getFormErrors(submitError);
      setError(result.message);
      const serverData = submitError?.response?.data;
      const serverCode = serverData?.error?.code ?? serverData?.code ?? submitError?.code;
      const serverMessage = [serverData?.message, serverData?.error?.message, serverData?.error]
        .filter((value) => typeof value === "string").join(" ");
      if (serverCode === 11000 || /duplicate key|unique_id/i.test(serverMessage)) {
        const duplicateFields = Object.fromEntries(
          ["brand", "name", "socket", "chipset", "ramType"].map((field) => [field, "Part of an existing motherboard product."]),
        );
        setFieldErrors({ ...result.fieldErrors, ...duplicateFields });
      } else if (Object.keys(result.fieldErrors).length) {
        setFieldErrors(result.fieldErrors);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentSocket = motherboard?.socket;
  const currentRamType = motherboard?.ramType;
  const availableSockets = uniqueById(sockets, currentSocket, "socket_id");
  const availableRamTypes = uniqueById(ramTypes, currentRamType, "type_id");
  const currentBrand = typeof motherboard?.brand === "object" ? motherboard.brand : null;
  const availableBrands = currentBrand
    ? uniqueById(brands, { id: currentBrand.id, name: currentBrand.name }, "id")
    : brands;
  const disabled = isSubmitting || isLoadingOptions;

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Trigger render={<Button type="button" variant={isEditing ? "ghost" : "outline"} size={isEditing ? "icon-sm" : "default"} aria-label={isEditing ? `Edit ${motherboard?.name ?? "motherboard"}` : undefined} />}>
        {isEditing ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {!isEditing && "Add Motherboard"}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b px-4 sm:px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{isEditing ? "Edit Motherboard" : "Add Motherboard"}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">
                {isEditing ? "Update the product details and save your changes." : "Enter the motherboard details, pricing, and optional store links."}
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
                <MotherboardInputField
                  id={`${idPrefix}-name`}
                  label="Product name"
                  value={values.name}
                  placeholder="e.g. MSI PRO B760M-A WIFI DDR4 Motherboard"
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
                  <MotherboardSelectField
                    id={`${idPrefix}-socket`}
                    label="Socket"
                    value={values.socket}
                    options={availableSockets.map((socket) => ({ value: String(socket.socket_id), label: socket.socketName }))}
                    placeholder={isLoadingOptions ? "Loading sockets..." : "Choose a socket"}
                    error={fieldErrors.socket}
                    disabled={disabled}
                    onChange={(value) => updateValue("socket", value)}
                  />
                  <MotherboardInputField
                    id={`${idPrefix}-chipset`}
                    label="Chipset"
                    value={values.chipset}
                    placeholder="e.g. B760"
                    error={fieldErrors.chipset}
                    disabled={isSubmitting}
                    onChange={(value) => updateValue("chipset", value)}
                  />
                  <MotherboardSelectField
                    id={`${idPrefix}-ramType`}
                    label="RAM type"
                    value={values.ramType}
                    options={availableRamTypes.map((type) => ({ value: String(type.type_id), label: type.typeName }))}
                    placeholder={isLoadingOptions ? "Loading RAM types..." : "Choose a RAM type"}
                    error={fieldErrors.ramType}
                    disabled={disabled}
                    onChange={(value) => updateValue("ramType", value)}
                  />
                </div>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold">Pricing</h3>
                <div className={`grid grid-cols-1 gap-4 ${isEditing ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  <MotherboardInputField id={`${idPrefix}-mrp_price`} label="MRP" value={values.mrp_price} type="number" min="1" step="1" prefix="₹" placeholder="5999" error={fieldErrors.mrp_price} disabled={isSubmitting} onChange={(value) => updateValue("mrp_price", value)} />
                  <MotherboardInputField id={`${idPrefix}-sale_price`} label="Quote price" value={values.sale_price} type="number" min="1" step="1" prefix="₹" placeholder="4999" error={fieldErrors.sale_price} disabled={isSubmitting} onChange={(value) => updateValue("sale_price", value)} />
                  {isEditing && !hidesCostPrice(motherboard) && <MotherboardInputField id={`${idPrefix}-cost_price`} label="Minimum price" required={false} value={values.cost_price} type="number" min="1" step="1" prefix="₹" placeholder="Optional" error={fieldErrors.cost_price} disabled={isSubmitting} onChange={(value) => updateValue("cost_price", value)} />}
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
                  {isSubmitting ? "Saving..." : isEditing ? "Save changes" : "Add Motherboard"}
                </Button>
              </div>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MotherboardInputField({ id, label, value, onChange, error, prefix, disabled, required = true, ...inputProps }) {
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

function MotherboardSelectField({ id, label, value, onChange, options, placeholder, error, disabled }) {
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
