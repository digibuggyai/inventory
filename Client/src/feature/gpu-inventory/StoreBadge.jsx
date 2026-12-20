import { Plus } from "lucide-react";

// Small badge in the store's logo colour ("MD" red, "Vishal" indigo).
// `badge` is an optional shorter name for stores with long labels.
// White text on a solid fill stays readable in light and dark mode.
export function StoreBadge({ source, href, className = "" }) {
  const classes = `inline-flex h-5 min-w-12 items-center justify-center rounded px-1.5 text-[11px] font-semibold leading-none text-white dark:ring-1 dark:ring-inset dark:ring-white/20 ${className}`;
  // `accent` (optional): a thin second-colour strip on the right edge
  const style = source.accent
    ? { background: `linear-gradient(to right, ${source.color} calc(100% - 4px), ${source.accent} 0)` }
    : { backgroundColor: source.color };

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title={`Open on ${source.label}`}
        style={style}
        className={`${classes} transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50`}
      >
        {source.badge ?? source.label}
      </a>
    );
  }

  return (
    <span style={style} className={classes}>
      {source.badge ?? source.label}
    </span>
  );
}

// Dashed outline badge ("+ MD") for a store the product has no link for yet.
export function MissingStoreBadge({ source }) {
  return (
    <span
      style={{ color: source.color, borderColor: source.color }}
      className="inline-flex h-5 min-w-12 items-center justify-center gap-px rounded border border-dashed px-0.5 text-[11px] font-semibold leading-none dark:text-foreground! dark:border-foreground/40!"
    >
      <Plus className="size-2.5 shrink-0" strokeWidth={3} aria-hidden="true" />
      {source.badge ?? source.label}
    </span>
  );
}
