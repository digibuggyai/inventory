import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { RequestLinkDialog } from "@/components/discrepancy/RequestLinkDialog";
import { AddLinkInline } from "./AddLinkInline";
import { PRICE_SOURCES } from "./priceSources";
import { StoreBadge } from "./StoreBadge";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

// Vishal links are stored as Shopify ".js" JSON endpoints; open the real page instead.
const toVishalProductPage = (link) =>
  String(link ?? "").replace(/\.js(?:[?#].*)?$/i, "");

// Show every linked store, including links that haven't returned scrape data.
function getCompetitorPrices(gpu) {
  const urls = Array.isArray(gpu?.urls) ? gpu.urls : [];
  return PRICE_SOURCES.flatMap((source) => {
    const ref = urls.find((url) => url?.siteName === source.siteName);
    if (!ref) return [];
    const scraped = ref.scraped ?? {};
    const inStock =
      typeof scraped.inStock === "boolean" ? scraped.inStock : null;
    const parsedSalePrice =
      scraped.sale_price == null || scraped.sale_price === ""
        ? null
        : Number(scraped.sale_price);
    return [
      {
        source,
        label: source.label,
        link:
          source.siteName === "vishalperipherals"
            ? toVishalProductPage(ref.link)
            : ref.link,
        inStock,
        salePrice: Number.isFinite(parsedSalePrice) ? parsedSalePrice : null,
      },
    ];
  });
}

// Lowest in-stock price first; out of stock / no price go after them.
function byLowestPrice(a, b) {
  const rank = (p) => (p.salePrice != null && p.inStock !== false ? 0 : 1);
  return rank(a) - rank(b) || (a.salePrice ?? Infinity) - (b.salePrice ?? Infinity);
}

// Each store the product has no link for gets an "Add link" row:
// canRequestLink (users) sends a request to the admin, onAddLink (admin) adds it right away.
// Only the first `limit` rows show (cheapest first); the rest open with "+N more".
export function GpuCompetitorPrices({ gpu, canRequestLink = false, onAddLink, limit = 2 }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const prices = getCompetitorPrices(gpu).sort(byLowestPrice);
  const missing = canRequestLink || onAddLink
    ? PRICE_SOURCES.filter(
        (source) =>
          !prices.some((price) => price.source.siteName === source.siteName),
      )
    : [];

  if (prices.length === 0 && missing.length === 0) {
    return <span className="text-xs text-muted-foreground">No Link</span>;
  }

  // Admin (onAddLink): price rows, then one "Add link" row per missing store.
  // User: price rows only, plus one "Add link" button at the end.
  const storeRows = onAddLink ? missing : [];
  const hiddenCount = Math.max(0, prices.length + storeRows.length - limit);
  const visible = isExpanded ? Infinity : limit;
  const shownPrices = prices.slice(0, visible);
  const shownMissing = storeRows.slice(0, Math.max(0, visible - prices.length));

  return (
    <ul className={`flex flex-col text-sm ${onAddLink ? "gap-2" : "gap-1.5"}`}>
      {shownPrices.map(({ source, label, link, inStock, salePrice }) => (
        <li
          key={label}
          className="grid grid-cols-[4rem_5.5rem] items-center gap-x-1 whitespace-nowrap"
        >
          <StoreBadge source={source} href={link} />
          {inStock === false ? (
            <span className="text-right text-xs font-medium text-destructive">
              Out of stock
            </span>
          ) : salePrice != null ? (
            <span className="text-right font-medium tabular-nums text-foreground">
              {rupees.format(salePrice)}
            </span>
          ) : inStock === true ? (
            <span className="text-right text-xs text-muted-foreground">
              No price
            </span>
          ) : (
            <span className="text-right text-xs text-muted-foreground">
              No data
            </span>
          )}
        </li>
      ))}
      {shownMissing.map((source) => (
        <li key={source.siteName}>
          <AddLinkInline
            store={source}
            missing={missing}
            productName={gpu.name}
            onAdd={onAddLink}
          />
        </li>
      ))}
      {(hiddenCount > 0 || (!onAddLink && missing.length > 0)) && (
        <li className="flex items-center gap-2">
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setIsExpanded((open) => !open)}
              aria-expanded={isExpanded}
              className="-mx-1 inline-flex items-center gap-0.5 rounded px-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                  Show less
                </>
              ) : (
                <>
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                  {hiddenCount} more
                </>
              )}
            </button>
          )}
          {!onAddLink && missing.length > 0 && <RequestLinkDialog product={gpu} />}
        </li>
      )}
    </ul>
  );
}
