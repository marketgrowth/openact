/** Column widths in pixels, by column id. ResizableTable keeps them in the browser. */
export type ColumnWidths = Record<string, number>;

/** Reads saved widths. Returns null when there are none, or when the text is not a list of widths. */
export function readWidths(text: string | null): ColumnWidths | null {
  if (!text) return null;
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return null;
  }
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
  const widths = Object.entries(saved).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] > 0);
  return widths.length ? Object.fromEntries(widths) : null;
}

/** Keeps a column no narrower than its minimum and no wider than the page. The minimum wins on a very small page. */
export function clampWidth(width: number, min: number, page: number): number {
  return Math.round(Math.max(min, Math.min(width, page)));
}
