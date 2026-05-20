/**
 * Bracketed-span style extension.
 *
 * Source form:  [some text]{font=Georgia size=18 color=#900 bold italic}
 * HTML form:    <span data-bw-style="font=Georgia size=18 color=#900 bold italic"
 *                     style="font-family:'Georgia';font-size:18pt;color:#900;font-weight:bold;font-style:italic">some text</span>
 *
 * MVP limitation: brackets in `inner` are not supported (no nesting / no escape).
 */

const SPAN_RE = /\[([^\[\]\n]+)\]\{([^{}\n]+)\}/g;

export interface StyleAttrs {
  font?: string;
  size?: number;     // pt
  color?: string;
  bgcolor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align?: "left" | "center" | "right" | "justify";
  class?: string;
}

export function parseAttrs(raw: string): StyleAttrs {
  const out: StyleAttrs = {};
  // Tokens separated by whitespace, but values may be quoted (e.g. font="Times New Roman").
  const tokens = tokenize(raw);
  for (const tok of tokens) {
    const eq = tok.indexOf("=");
    if (eq === -1) {
      const k = tok.toLowerCase();
      if (k === "bold" || k === "italic" || k === "underline" || k === "strike") {
        (out as any)[k] = true;
      }
      continue;
    }
    const key = tok.slice(0, eq).trim().toLowerCase();
    let val = tok.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key === "size") {
      const n = parseFloat(val);
      if (!isNaN(n)) out.size = n;
    } else if (key === "font" || key === "color" || key === "bgcolor" || key === "class") {
      (out as any)[key] = val;
    } else if (key === "align") {
      if (val === "left" || val === "center" || val === "right" || val === "justify") {
        out.align = val;
      }
    }
  }
  return out;
}

function tokenize(raw: string): string[] {
  const out: string[] = [];
  let buf = "";
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote) {
      buf += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      buf += c;
      continue;
    }
    if (/\s/.test(c)) {
      if (buf) { out.push(buf); buf = ""; }
      continue;
    }
    buf += c;
  }
  if (buf) out.push(buf);
  return out;
}

export function attrsToInlineStyle(attrs: StyleAttrs): string {
  const parts: string[] = [];
  if (attrs.font) parts.push(`font-family:'${attrs.font}'`);
  if (attrs.size) parts.push(`font-size:${attrs.size}pt`);
  if (attrs.color) parts.push(`color:${attrs.color}`);
  if (attrs.bgcolor) parts.push(`background-color:${attrs.bgcolor}`);
  if (attrs.bold) parts.push(`font-weight:bold`);
  if (attrs.italic) parts.push(`font-style:italic`);
  const deco: string[] = [];
  if (attrs.underline) deco.push("underline");
  if (attrs.strike) deco.push("line-through");
  if (deco.length) parts.push(`text-decoration:${deco.join(" ")}`);
  if (attrs.align) parts.push(`text-align:${attrs.align}`);
  return parts.join(";");
}

export function attrsToSource(attrs: StyleAttrs): string {
  // Canonical attribute order: alphabetical, booleans first.
  const bools: string[] = [];
  const kvs: string[] = [];
  if (attrs.bold) bools.push("bold");
  if (attrs.italic) bools.push("italic");
  if (attrs.strike) bools.push("strike");
  if (attrs.underline) bools.push("underline");
  if (attrs.align) kvs.push(`align=${attrs.align}`);
  if (attrs.bgcolor) kvs.push(`bgcolor=${attrs.bgcolor}`);
  if (attrs.class) kvs.push(`class=${attrs.class}`);
  if (attrs.color) kvs.push(`color=${attrs.color}`);
  if (attrs.font) kvs.push(`font=${needsQuote(attrs.font) ? `"${attrs.font}"` : attrs.font}`);
  if (attrs.size) kvs.push(`size=${attrs.size}`);
  return [...bools.sort(), ...kvs].join(" ");
}

function needsQuote(v: string): boolean {
  return /\s/.test(v);
}

/** Pre-process source: convert bracketed style spans into HTML spans before markdown parsing. */
export function preprocessStyleSpans(source: string): string {
  return source.replace(SPAN_RE, (_match, inner: string, raw: string) => {
    const attrs = parseAttrs(raw);
    const style = attrsToInlineStyle(attrs);
    const dataAttr = attrsToSource(attrs);
    const escapedData = dataAttr.replace(/"/g, "&quot;");
    return `<span data-bw-style="${escapedData}" style="${style}">${inner}</span>`;
  });
}
