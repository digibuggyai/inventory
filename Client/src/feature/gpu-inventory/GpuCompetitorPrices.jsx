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

// Each store the product has no link for gets an "Add link" row:
// canRequestLink (users) sends a request to the admin, onAddLink (admin) adds it right away.
export function GpuCompetitorPrices({ gpu, canRequestLink = false, onAddLink }) {
  const prices = getCompetitorPrices(gpu);
  const missing = canRequestLink || onAddLink
    ? PRICE_SOURCES.filter(
        (source) =>
          !prices.some((price) => price.source.siteName === source.siteName),
      )
    : [];

  if (prices.length === 0 && missing.length === 0) {
    return <span className="text-xs text-muted-foreground">No Link</span>;
  }

  return (
    <ul className="flex flex-col gap-1 text-sm">
      {prices.map(({ source, label, link, inStock, salePrice }) => (
        <li
          key={label}
          className="grid grid-cols-[3.5rem_5.5rem] items-center gap-x-1 whitespace-nowrap"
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
      {missing.map((source) => (
        <li key={source.siteName}>
          {onAddLink ? (
            <AddLinkInline
              store={source}
              missing={missing}
              productName={gpu.name}
              onAdd={onAddLink}
            />
          ) : (
            <RequestLinkDialog product={gpu} store={source} />
          )}
        </li>
      ))}
    </ul>
  );
}
