import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PRICE_SOURCE_NAMES, detectPriceSource } from "./priceSources";
import { StoreBadge } from "./StoreBadge";

// One optional product link per store (see PRICE_SOURCES). The section heading lives in the form.
export function UrlReferenceFields({
  links,
  idPrefix,
  disabled = false,
  onChange,
  errors = [], // errors from submitting, by link index
  sectionError, // server error about the links as a whole
}) {
  const sources = links.map(detectPriceSource);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {sectionError && (
        <p role="alert" className="text-xs text-destructive sm:col-span-2">
          {sectionError}
        </p>
      )}
      {links.map((link, index) => {
        const id = `${idPrefix}-link-${index}`;
        const hintId = `${id}-hint`;
        const source = sources[index];
        const isUnsupported = link.trim() !== "" && !source;
        const isDuplicate =
          source != null &&
          sources.findIndex((s) => s?.siteName === source.siteName) !== index;
        const problem =
          errors[index] ??
          (isUnsupported
            ? `Not an ${PRICE_SOURCE_NAMES} product link.`
            : isDuplicate
              ? `${source.label} link already added.`
              : "");

        return (
          <Field key={id} data-invalid={problem ? "true" : undefined}>
            <FieldLabel htmlFor={id}>
              Link {index + 1}
              {source && !problem && <StoreBadge source={source} className="ml-auto" />}
            </FieldLabel>
            <div className="relative">
              <Input
                id={id}
                type="url"
                value={link}
                onChange={(event) => onChange(index, event.target.value)}
                placeholder="Paste a product link"
                disabled={disabled}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? hintId : undefined}
                className={`h-10 ${link ? "pr-9" : ""}`}
              />
              {link && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Clear link ${index + 1}`}
                  onClick={() => onChange(index, "")}
                  disabled={disabled}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  <X aria-hidden="true" />
                </Button>
              )}
            </div>
            {problem && (
              <FieldDescription id={hintId} className="text-destructive">
                {problem}
              </FieldDescription>
            )}
          </Field>
        );
      })}
    </div>
  );
}
