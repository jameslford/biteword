/**
 * DOM -> source serializer. Runs in the webview.
 *
 * Maps a contenteditable DOM tree (the rendered document) back to the
 * BiteWord source format (markdown + bracketed style spans).
 *
 * The output is the document body only; front matter is preserved separately
 * by the host extension (which never round-trips it through the DOM).
 */

import { StyleAttrs, attrsToSource, parseAttrs } from "./style-spans";

export function serializeBody(root: Element): string {
  const out: string[] = [];
  for (const child of Array.from(root.children)) {
    const block = serializeBlock(child as HTMLElement);
    if (block !== null) out.push(block);
  }
  // Collapse runs of blank lines.
  return out.join("\n\n").replace(/\n{3,}/g, "\n\n").trimEnd() + (out.length ? "\n" : "");
}

function serializeBlock(el: HTMLElement): string | null {
  const tag = el.tagName;
  switch (tag) {
    case "H1": return "# " + serializeInline(el);
    case "H2": return "## " + serializeInline(el);
    case "H3": return "### " + serializeInline(el);
    case "H4": return "#### " + serializeInline(el);
    case "H5": return "##### " + serializeInline(el);
    case "H6": return "###### " + serializeInline(el);
    case "P":  return wrapBlockAlign(el, serializeInline(el));
    case "BLOCKQUOTE": return serializeBlockquote(el);
    case "UL": return serializeList(el, false);
    case "OL": return serializeList(el, true);
    case "PRE": return serializePre(el);
    case "HR": return "---";
    case "DIV": {
      // Treat unknown divs as transparent containers.
      const inner = Array.from(el.children).map(c => serializeBlock(c as HTMLElement)).filter(s => s !== null).join("\n\n");
      return inner || null;
    }
    default:
      // Unknown block: fall back to inline serialization on a line.
      return serializeInline(el);
  }
}

function wrapBlockAlign(el: HTMLElement, inner: string): string {
  const align = (el.style.textAlign || "").toLowerCase();
  if (align === "center" || align === "right" || align === "justify") {
    // Use bracketed span form for block-level alignment in MVP.
    return `[${inner}]{align=${align}}`;
  }
  return inner;
}

function serializeBlockquote(el: HTMLElement): string {
  const inner = Array.from(el.children).map(c => serializeBlock(c as HTMLElement)).filter(s => s !== null).join("\n\n");
  return inner.split("\n").map(l => "> " + l).join("\n");
}

function serializeList(el: HTMLElement, ordered: boolean): string {
  const items = Array.from(el.children).filter(c => c.tagName === "LI") as HTMLElement[];
  return items.map((li, i) => {
    const marker = ordered ? `${i + 1}. ` : "- ";
    const body = serializeListItem(li);
    return marker + body.replace(/\n/g, "\n  ");
  }).join("\n");
}

function serializeListItem(li: HTMLElement): string {
  // List item may contain inline text and/or nested blocks.
  const parts: string[] = [];
  let inlineBuf: string[] = [];
  const flush = () => {
    if (inlineBuf.length) { parts.push(inlineBuf.join("")); inlineBuf = []; }
  };
  for (const node of Array.from(li.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      inlineBuf.push(escapeInlineText(node.textContent || ""));
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const e = node as HTMLElement;
      if (isBlockTag(e.tagName)) {
        flush();
        const b = serializeBlock(e);
        if (b !== null) parts.push(b);
      } else {
        inlineBuf.push(serializeInlineNode(e));
      }
    }
  }
  flush();
  return parts.join("\n\n");
}

function serializePre(el: HTMLElement): string {
  const code = el.querySelector("code");
  const text = (code || el).textContent || "";
  const lang = code ? (Array.from(code.classList).find(c => c.startsWith("language-")) || "").replace("language-", "") : "";
  return "```" + lang + "\n" + text.replace(/\n$/, "") + "\n```";
}

function isBlockTag(tag: string): boolean {
  return ["P","H1","H2","H3","H4","H5","H6","UL","OL","BLOCKQUOTE","PRE","HR","DIV","TABLE"].includes(tag);
}

function serializeInline(el: Element): string {
  let out = "";
  for (const node of Array.from(el.childNodes)) {
    out += serializeInlineNode(node);
  }
  return out;
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeInlineText(node.textContent || "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName;
  switch (tag) {
    case "STRONG":
    case "B":      return `**${serializeInline(el)}**`;
    case "EM":
    case "I":      return `*${serializeInline(el)}*`;
    case "CODE":   return "`" + (el.textContent || "") + "`";
    case "A": {
      const href = el.getAttribute("href") || "";
      return `[${serializeInline(el)}](${href})`;
    }
    case "IMG": {
      const src = el.getAttribute("src") || "";
      const alt = el.getAttribute("alt") || "";
      return `![${alt}](${src})`;
    }
    case "BR":     return "  \n";
    case "SPAN":   return serializeSpan(el);
    default:       return serializeInline(el);
  }
}

function serializeSpan(el: HTMLElement): string {
  const inner = serializeInline(el);
  const dataAttr = el.getAttribute("data-bw-style");
  let attrs: StyleAttrs;
  if (dataAttr) {
    attrs = parseAttrs(dataAttr);
  } else {
    attrs = attrsFromStyle(el);
  }
  const asSource = attrsToSource(attrs);
  if (!asSource) return inner;
  return `[${inner}]{${asSource}}`;
}

function attrsFromStyle(el: HTMLElement): StyleAttrs {
  const s = el.style;
  const attrs: StyleAttrs = {};
  if (s.fontFamily) attrs.font = s.fontFamily.replace(/^['"]|['"]$/g, "");
  if (s.fontSize) {
    const m = s.fontSize.match(/([\d.]+)(pt|px)?/);
    if (m) {
      let n = parseFloat(m[1]);
      if (m[2] === "px") n = n * 72 / 96;
      attrs.size = Math.round(n);
    }
  }
  if (s.color) attrs.color = s.color;
  if (s.backgroundColor) attrs.bgcolor = s.backgroundColor;
  if (s.fontWeight === "bold" || parseInt(s.fontWeight) >= 600) attrs.bold = true;
  if (s.fontStyle === "italic") attrs.italic = true;
  const deco = s.textDecorationLine || s.textDecoration || "";
  if (/underline/.test(deco)) attrs.underline = true;
  if (/line-through/.test(deco)) attrs.strike = true;
  return attrs;
}

// Minimal escape set: only characters that can begin/end an *inline* markdown
// construct mid-line. Block-starters (# - > 1.) are handled by the serializer
// itself (it emits them) and don't need escaping in user text since markdown
// only recognizes them at the start of a line, which the serializer controls.
const INLINE_ESCAPE_RE = /([\\`*_\[\]])/g;

function escapeInlineText(t: string): string {
  return t.replace(INLINE_ESCAPE_RE, "\\$1");
}
