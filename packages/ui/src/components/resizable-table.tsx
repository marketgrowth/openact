import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { clampWidth, readWidths, type ColumnWidths } from "../lib/column-widths";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "./table";

/*
 * ResizableTable: the shadcn/ui table with a handle on the right edge of each column.
 * Drag a handle to set the column's width. Text in the cells wraps, so a narrow column still shows all of it.
 *
 * Until the person moves a handle, the browser sizes the columns to fit. The first move keeps every width as it is
 * on the screen, and from then on only the moved column changes. When the columns are wider than the page, the table
 * scrolls. When they are narrower, the space stays empty on the right (the `after:` cell in each row).
 * The widths stay in this browser, under `storageKey`. Double-click a handle, or press Enter on it, to go back.
 *
 * Give the rows as children: <TableRow> with one <TableCell> per column, in the same order.
 * Hide a column on small screens with the same class on the column and on its cells.
 */

export interface ResizableColumn {
  /** The name that the saved widths use. Do not change it after a release. */
  id: string;
  label: string;
  /** The width in pixels for a column that shows for the first time after the person set the others. */
  width: number;
  /** The smallest width in pixels. 80 when left out. */
  min?: number;
  className?: string;
}

const STEP = 16;
const minOf = (c: ResizableColumn) => c.min ?? 80;

export function ResizableTable({
  columns,
  storageKey,
  className,
  children
}: {
  columns: ResizableColumn[];
  storageKey: string;
  className?: string;
  children: ReactNode;
}) {
  const [widths, setWidths] = useState<ColumnWidths | null>(() => load(storageKey));
  // The width of the column whose handle has the focus, for screen readers.
  const [measured, setMeasured] = useState<number>();
  const headers = useRef<HTMLTableRowElement>(null);
  const drag = useRef<{ id: string; x: number; start: number } | null>(null);
  const latest = useRef(widths);

  useEffect(() => {
    latest.current = load(storageKey);
    setWidths(latest.current);
  }, [storageKey]);

  /** The width of each column on the screen. Leaves out the columns that a small screen hides. */
  const shown = (): ColumnWidths => {
    const out: ColumnWidths = {};
    headers.current?.querySelectorAll<HTMLElement>("th[data-column]").forEach((th) => {
      if (th.offsetWidth) out[th.dataset.column!] = Math.round(th.getBoundingClientRect().width);
    });
    return out;
  };

  const resize = (c: ResizableColumn, width: number) => {
    const page = headers.current?.closest<HTMLElement>("[data-slot=table-container]")?.clientWidth ?? Infinity;
    const next = clampWidth(width, minOf(c), page);
    latest.current = { ...(latest.current ?? shown()), [c.id]: next };
    setWidths(latest.current);
    setMeasured(next);
  };

  const reset = () => {
    latest.current = null;
    setWidths(null);
    save(storageKey, null);
  };

  const handle = (c: ResizableColumn) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: c.id, x: e.clientX, start: shown()[c.id] ?? c.width };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (d?.id === c.id && e.clientX !== d.x) resize(c, d.start + e.clientX - d.x);
    },
    // Runs when the person lets go, and when the browser stops the drag.
    onLostPointerCapture: () => {
      if (drag.current) save(storageKey, latest.current);
      drag.current = null;
    },
    onDoubleClick: reset,
    onFocus: () => setMeasured(shown()[c.id]),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        return reset();
      }
      const by = e.key === "ArrowLeft" ? -STEP : e.key === "ArrowRight" ? STEP : 0;
      if (!by) return;
      e.preventDefault();
      resize(c, (shown()[c.id] ?? c.width) + by);
      save(storageKey, latest.current);
    }
  });

  return (
    <div className="@container">
      <Table
        className={cn(
          // Break a long word only when the column is too narrow for it.
          "[&_td]:wrap-break-word",
          widths && "table-fixed [&_td]:max-w-none [&_td]:min-w-0 [&_td]:whitespace-normal [&_tr]:after:table-cell [&_tr]:after:content-['']",
          className
        )}
        data-resized={widths ? "" : undefined}
      >
        <TableHeader>
          <TableRow ref={headers}>
            {columns.map((c, i) => (
              <TableHead
                key={c.id}
                data-column={c.id}
                aria-label={c.label}
                className={cn("relative pr-4", c.className)}
                // A width from a large window never makes a column wider than a small one (`cqi` is the page's width).
                style={widths ? { width: `min(${widths[c.id] ?? c.width}px, 100cqi)` } : undefined}
              >
                <span className={widths ? "block truncate" : undefined}>{c.label}</span>
                <span
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`${c.label} column width`}
                  aria-valuemin={minOf(c)}
                  aria-valuenow={widths?.[c.id] ?? measured ?? c.width}
                  tabIndex={0}
                  title="Drag to change the width. Double-click to reset all columns."
                  className="group/handle absolute inset-y-0 right-0 flex w-3 cursor-col-resize touch-none justify-end outline-none select-none"
                  data-resize={c.id}
                  {...handle(c)}
                >
                  <span
                    className={cn(
                      "my-2.5 w-px group-hover/handle:my-0 group-hover/handle:w-0.5 group-hover/handle:bg-ring group-focus-visible/handle:my-0 group-focus-visible/handle:w-0.5 group-focus-visible/handle:bg-ring group-active/handle:my-0 group-active/handle:w-0.5 group-active/handle:bg-ring",
                      // The last line sits on the table's edge until the columns have their own widths.
                      (widths || i < columns.length - 1) && "bg-border"
                    )}
                  />
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

function load(key: string): ColumnWidths | null {
  try {
    return readWidths(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function save(key: string, widths: ColumnWidths | null) {
  try {
    if (widths) localStorage.setItem(key, JSON.stringify(widths));
    else localStorage.removeItem(key);
  } catch {
    // Private windows can refuse storage. The widths then last until the page closes.
  }
}
