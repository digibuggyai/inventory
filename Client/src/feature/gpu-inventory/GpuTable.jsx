import { ChevronLeft, ChevronRight } from "lucide-react";

// Column alignment comes from `meta.align` in columns.jsx ("left" | "center" | "right").
const JUSTIFY = { left: "justify-start", center: "justify-center", right: "justify-end" };
const TEXT = { left: "text-left", center: "text-center", right: "text-right" };
const alignOf = (column) => column.columnDef.meta?.align ?? "center";
// The column with `meta.grow` (Product) gets about a third of the width; the rest is shared by the other columns
const growOf = (column) => (column.columnDef.meta?.grow ? "w-[34%]" : "");

export function GpuTable({ table, emptyMessage, resultCount }) {
  const rows = table.getRowModel().rows;

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[52rem] border-collapse text-sm">
          <thead className="bg-muted/40">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b">
                {headerGroup.headers.map((header) => {
                  const align = alignOf(header.column);
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      className={`h-10 whitespace-nowrap px-3 text-xs font-medium text-muted-foreground ${TEXT[align]} ${growOf(header.column)}`}
                    >
                      {header.isPlaceholder ? null : (
                        <div className={`flex ${JUSTIFY[align]}`}>
                          <table.FlexRender header={header} />
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b transition-colors last:border-0 hover:bg-muted/30"
                >
                  {row.getVisibleCells().map((cell) => {
                    const align = alignOf(cell.column);
                    return (
                      <td
                        key={cell.id}
                        className={`whitespace-nowrap px-3 py-2.5 align-middle ${TEXT[align]}`}
                      >
                        <div className={`flex ${JUSTIFY[align]}`}>
                          <table.FlexRender cell={cell} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={table.getVisibleLeafColumns().length}
                  className="h-28 px-4 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2.5 sm:px-4">
        <p className="text-sm text-muted-foreground">
          Showing {rows.length} of {resultCount}{" "}
          {resultCount === 1 ? "product" : "products"}
        </p>
        <div className="flex items-center gap-2">
          <PageButton
            label="Previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </PageButton>
          <PageButton
            label="Next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </PageButton>
        </div>
      </footer>
    </div>
  );
}

function PageButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex size-8 items-center justify-center rounded-md border transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}
