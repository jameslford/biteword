/** Parse a length like "72", "1in", "2.54cm", "96px" into pixels (96dpi). */
export function lengthToPx(value: number | string | undefined, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "number") return value;
  const m = String(value).trim().match(/^(-?[\d.]+)\s*(px|in|cm|mm|pt)?$/i);
  if (!m) return fallback;
  const n = parseFloat(m[1]);
  const unit = (m[2] || "px").toLowerCase();
  switch (unit) {
    case "px": return n;
    case "in": return n * 96;
    case "cm": return n * (96 / 2.54);
    case "mm": return n * (96 / 25.4);
    case "pt": return n * (96 / 72);
    default: return n;
  }
}
