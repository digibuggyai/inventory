import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SOURCE_FILTER_OPTIONS } from "@/lib/inventory-filter-options";

const ADMIN_ONLY_FILTER_KEYS = new Set(["isWebsitePage", "needReview"]);
// brand has its own quick dropdown next to Source, so it's not in the Filters panel
const BRAND_KEY = "brand.name";

// a filter value as a list ("msi" -> ["msi"])
function asList(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function hasFilterValue(value) {
  return Array.isArray(value)
    ? value.length > 0
    : value !== "" && value != null;
}

function countFilters(filters) {
  return Object.values(filters).filter(hasFilterValue).length;
}

export function InventoryFilterPanel({
  productLabel,
  groups,
  filters,
  canManage = false,
  onApply,
  costPriceVisible = true,
  onCostPriceVisibilityChange,
  reviewCount,
  onShowReviews,
  // pages with quick filters use the compact toolbar: search on top, one row of dropdowns below
  search,
  quickGroups,
  quickSelected = {},
  onQuickToggle,
  onQuickClear,
}) {
  const isCompact = Boolean(quickGroups);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const selectedSources = useMemo(() => asList(filters.source), [filters.source]);
  const selectedBrands = useMemo(() => asList(filters[BRAND_KEY]), [filters]);
  const brandOptions = useMemo(
    () => groups.flatMap((group) => group.fields).find((field) => field.key === BRAND_KEY)?.options ?? [],
    [groups],
  );
  const rootRef = useRef(null);
  // a field that already has a quick dropdown is not repeated in the Filters panel
  const quickFieldKeys = useMemo(
    () => new Set((quickGroups ?? []).map((group) => group.fieldKey)),
    [quickGroups],
  );
  const visibleGroups = useMemo(
    () => groups
      .map((group) => ({
        ...group,
        fields: group.fields.filter(
          (field) => field.key !== BRAND_KEY && !quickFieldKeys.has(field.key) && (canManage || !ADMIN_ONLY_FILTER_KEYS.has(field.key)),
        ),
      }))
      .filter((group) => group.fields.length > 0),
    [canManage, groups, quickFieldKeys],
  );
  const visibleFilterKeys = useMemo(
    () => new Set(visibleGroups.flatMap((group) => group.fields.map((field) => field.key))),
    [visibleGroups],
  );
  const visibleFilters = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([key]) => visibleFilterKeys.has(key))),
    [filters, visibleFilterKeys],
  );
  const visibleDraft = useMemo(
    () => Object.fromEntries(Object.entries(draft).filter(([key]) => visibleFilterKeys.has(key))),
    [draft, visibleFilterKeys],
  );
  const activeCount = countFilters(visibleFilters);
  const draftCount = countFilters(visibleDraft);

  useEffect(() => {
    if (canManage) return;

    const nextFilters = Object.fromEntries(
      Object.entries(filters).filter(([key]) => !ADMIN_ONLY_FILTER_KEYS.has(key)),
    );
    if (Object.keys(nextFilters).length !== Object.keys(filters).length) {
      onApply(nextFilters);
    }
  }, [canManage, filters, onApply]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const appliedSummary = useMemo(() => {
    const selected = visibleGroups.flatMap((group) =>
      group.fields.flatMap((field) => {
        const value = visibleFilters[field.key];
        if (!hasFilterValue(value)) return [];
        const selectedValues = Array.isArray(value) ? value : [value];
        const labels = selectedValues.map(
          (selectedValue) =>
            field.options.find((item) => item.value === selectedValue)?.label ?? selectedValue,
        );
        return [`${field.label}: ${labels.join(", ")}`];
      }),
    );

    return selected;
  }, [visibleFilters, visibleGroups]);

  function updateDraft(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleDraftOption(key, optionValue) {
    setDraft((current) => {
      const selected = Array.isArray(current[key]) ? current[key] : [];
      const next = selected.includes(optionValue)
        ? selected.filter((value) => value !== optionValue)
        : [...selected, optionValue];
      return { ...current, [key]: next };
    });
  }

  function clearFilters() {
    setDraft({});
    onApply({});
    setIsOpen(false);
  }

  // Reset only clears the fields inside the panel, Brand and Source keep their values
  function resetPanel() {
    setDraft({});
    onApply(Object.fromEntries(Object.entries(filters).filter(([key]) => !visibleFilterKeys.has(key))));
    setIsOpen(false);
  }

  function applyFilters() {
    const nextFilters = Object.fromEntries(
      Object.entries(visibleDraft).filter(([, value]) => value !== "" && value != null),
    );
    if (selectedSources.length > 0) nextFilters.source = selectedSources;
    if (selectedBrands.length > 0) nextFilters[BRAND_KEY] = selectedBrands;
    onApply(nextFilters);
    setIsOpen(false);
  }

  // quick dropdowns (Source, Brand): each tick applies straight away
  function toggleQuickFilter(key, optionValue) {
    const selected = asList(filters[key]);
    const next = selected.includes(optionValue)
      ? selected.filter((value) => value !== optionValue)
      : [...selected, optionValue];
    const nextFilters = { ...filters };
    if (next.length > 0) nextFilters[key] = next;
    else delete nextFilters[key];
    onApply(nextFilters);
    setIsOpen(false);
  }

  function clearQuickFilter(key) {
    const nextFilters = { ...filters };
    delete nextFilters[key];
    onApply(nextFilters);
  }

  const filtersButton = (
    <Button
      type="button"
      variant={isOpen ? "secondary" : "outline"}
      aria-expanded={isOpen}
      aria-controls="inventory-filter-panel"
      onClick={() => {
        if (!isOpen) {
          setDraft(visibleFilters);
        }
        setIsOpen((open) => !open);
      }}
      className="rounded-full"
    >
      <SlidersHorizontal aria-hidden="true" />
      Filters
      {activeCount > 0 && (
        <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-semibold text-primary">
          {activeCount}
        </span>
      )}
      <ChevronDown
        className={`size-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
        aria-hidden="true"
      />
    </Button>
  );
  const reviewButton = onShowReviews && (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        setIsOpen(false);
        onShowReviews();
      }}
      disabled={reviewCount === 0}
      className="rounded-full"
    >
      <BadgeCheck aria-hidden="true" />
      Needs review
      <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">
        {reviewCount}
      </span>
    </Button>
  );
  const sourceDropdown = (
    <QuickFilterDropdown
      label="Source"
      compact={isCompact}
      allLabel="All sources"
      pluralLabel="sources"
      options={SOURCE_FILTER_OPTIONS}
      selected={selectedSources}
      onToggle={(value) => toggleQuickFilter("source", value)}
      onClear={() => clearQuickFilter("source")}
    />
  );
  const brandDropdown = brandOptions.length > 0 && (
    <QuickFilterDropdown
      label="Brand"
      compact={isCompact}
      allLabel="All brands"
      pluralLabel="brands"
      options={brandOptions}
      selected={selectedBrands}
      onToggle={(value) => toggleQuickFilter(BRAND_KEY, value)}
      onClear={() => clearQuickFilter(BRAND_KEY)}
    />
  );

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 flex-1 ${isOpen ? "z-50" : ""}`}
    >
      {isCompact ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {search}
            {filtersButton}
            {reviewButton}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {brandDropdown}
            {quickGroups.map((group) => {
              const selected = quickSelected[group.key] ?? [];
              // options that match nothing right now are hidden, a selected one always stays
              const options = group.options.filter(
                (option) => option.count > 0 || selected.includes(option.value),
              );
              return (
                <QuickFilterDropdown
                  key={group.key}
                  label={group.label}
                  compact
                  options={options}
                  selected={selected}
                  onToggle={(value) => onQuickToggle(group.key, value)}
                  onClear={() => onQuickClear(group.key)}
                />
              );
            })}
            {sourceDropdown}
            {(countFilters(filters) > 0 || countFilters(quickSelected) > 0) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onQuickClear();
                  if (countFilters(filters) > 0) clearFilters();
                }}
                className="rounded-full text-muted-foreground"
              >
                <X aria-hidden="true" />
                Clear all
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {filtersButton}
          {activeCount > 0 && (
            <>
              <span className="text-sm text-muted-foreground">
                {activeCount} {activeCount === 1 ? "filter" : "filters"} applied
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                Clear all
              </Button>
            </>
          )}
          {reviewButton}
          {sourceDropdown}
          {brandDropdown}
        </div>
      )}

      {activeCount > 0 && !isOpen && (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label="Applied filters">
          {appliedSummary.slice(0, 4).map((summary) => (
            <span key={summary} className="whitespace-nowrap">{summary}</span>
          ))}
          {appliedSummary.length > 4 && (
            <span>+{appliedSummary.length - 4} more</span>
          )}
        </div>
      )}

      {isOpen && (
        <section
          id="inventory-filter-panel"
          aria-label={`Filter ${productLabel}`}
          className="absolute left-0 top-full z-50 mt-2 max-h-[calc(100dvh-8rem)] w-[min(48rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border bg-card shadow-xl"
        >
          <header className="flex flex-wrap items-start justify-between gap-3 border-b px-4 sm:px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold">Filter {productLabel}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Combine product details and inventory status to narrow the list.
              </p>
            </div>
            {draftCount > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={resetPanel}>
                <X aria-hidden="true" />
                Reset
              </Button>
            )}
          </header>

          <div className="grid gap-4 p-4 md:grid-cols-2">
            {visibleGroups.map((group) => (
              <fieldset key={group.title} className="min-w-0 rounded-xl border bg-background/60 p-4">
                <legend className="sr-only">{group.title}</legend>
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.title}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  {group.fields.map((field) => (
                    <div
                      key={field.key}
                      className={`min-w-0 space-y-1.5 ${field.fullWidth ? "sm:col-span-2" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="block text-xs font-medium">{field.label}</span>
                        {field.multiple && (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-muted-foreground">
                              {Array.isArray(draft[field.key]) && draft[field.key].length > 0
                                ? `${draft[field.key].length} selected`
                                : "Any source"}
                            </span>
                            {Array.isArray(draft[field.key]) && draft[field.key].length > 0 && (
                              <button
                                type="button"
                                onClick={() => updateDraft(field.key, [])}
                                className="text-[11px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {field.multiple ? (
                        <div
                          role="group"
                          aria-label={field.label}
                          className="flex flex-wrap gap-1.5"
                        >
                          {field.options.map((option) => {
                            const selected = Array.isArray(draft[field.key])
                              ? draft[field.key]
                              : [];
                            const isSelected = selected.includes(option.value);
                            return (
                              <button
                                type="button"
                                key={option.value}
                                aria-pressed={isSelected}
                                onClick={() => toggleDraftOption(field.key, option.value)}
                                className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                                  isSelected
                                    ? "border-primary/30 bg-primary/10 text-primary"
                                    : "border-input bg-background text-foreground hover:bg-muted/60"
                                }`}
                              >
                                <span>{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="relative block">
                          <select
                            value={draft[field.key] ?? ""}
                            onChange={(event) => updateDraft(field.key, event.target.value)}
                            className="h-9 w-full appearance-none rounded-lg border border-input bg-background px-3 pr-8 text-sm outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <option value="">{field.emptyLabel ?? `Any ${field.label.toLowerCase()}`}</option>
                            {field.options.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>

          {onCostPriceVisibilityChange && (
            <fieldset className="border-t px-4 py-3 sm:px-5">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Visible columns
              </legend>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={costPriceVisible}
                  onChange={(event) => onCostPriceVisibilityChange(event.target.checked)}
                  className="size-4 rounded border-input accent-primary"
                />
                Show minimum price
              </label>
            </fieldset>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-4 sm:px-5 py-3">
            <p className="text-xs text-muted-foreground">
              {draftCount > 0 ? `${draftCount} selected ${draftCount === 1 ? "filter" : "filters"}` : "No filters selected"}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={applyFilters}>
                Apply filters
              </Button>
            </div>
          </footer>
        </section>
      )}
    </div>
  );
}

// Multi-select dropdown for a quick filter (Source, Brand). Each tick applies straight away.
// compact: only the label ("Socket") until something is picked, then "AM5 +1"
function QuickFilterDropdown({ label, allLabel, pluralLabel, options, selected, onToggle, onClear, compact = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const firstLabel = options.find((option) => option.value === selected[0])?.label ?? selected[0];
  let summary = allLabel;
  if (compact) {
    summary = selected.length > 1 ? `${firstLabel} +${selected.length - 1}` : firstLabel;
  } else if (selected.length > 0) {
    summary = selected.length === 1 ? firstLabel : `${selected.length} ${pluralLabel}`;
  }

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant={selected.length > 0 ? "secondary" : "outline"}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`Filter by ${label.toLowerCase()}: ${summary ?? "all"}`}
        disabled={options.length === 0}
        onClick={() => {
          // the menu is 13rem wide, keep it on the screen on phones
          const left = rootRef.current?.getBoundingClientRect().left ?? 0;
          setAlignRight(left + 208 > window.innerWidth - 8);
          setIsOpen((open) => !open);
        }}
        className="rounded-full"
      >
        {!compact && <span className="text-muted-foreground">{label}:</span>}
        {summary ?? label}
        <ChevronDown
          className={`size-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </Button>

      {isOpen && (
        <div
          role="group"
          aria-label={`Filter by ${label.toLowerCase()}`}
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-50 mt-2 w-52 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg`}
        >
          <div className="max-h-72 overflow-y-auto">
            {options.map((option) => {
              const isSelected = selected.includes(option.value);
              return (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggle(option.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 ${
                      isSelected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background"
                    }`}
                  >
                    {isSelected && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {option.label}
                  {option.count != null && (
                    <span className="ml-auto text-xs tabular-nums text-muted-foreground">{option.count}</span>
                  )}
                </label>
              );
            })}
          </div>
          {selected.length > 0 && (
            <div className="mt-1 border-t px-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClear();
                  setIsOpen(false);
                }}
                className="w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
