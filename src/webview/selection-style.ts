/**
 * Apply / inspect inline style on the current selection.
 *
 * Strategy: wrap the Range in a fresh <span data-bw-style="..." style="..."> and
 * let the host re-parse on the next debounced edit. We always go through a new
 * span (no attempt to merge adjacent spans) — the canonicalizer is responsible
 * for any normalization later. Empty selections style a zero-width span the
 * user is about to type into (a single insertion point).
 */
import { StyleAttrs, attrsToInlineStyle, attrsToSource, parseAttrs } from "../format/style-spans";

let lastEditableRange: Range | undefined;

document.addEventListener("selectionchange", () => {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (isInEditable(range.commonAncestorContainer)) lastEditableRange = range.cloneRange();
});

export function applyStyle(patch: Partial<StyleAttrs>): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = editableRange(sel);
  if (!range) return;
  if (!isInEditable(range.commonAncestorContainer)) return;

  if (range.collapsed) {
    // Insert an empty styled span; place caret inside.
    const span = makeSpan(patch);
    span.appendChild(document.createTextNode("\u200B")); // zero-width space anchor
    range.insertNode(span);
    const r2 = document.createRange();
    r2.setStart(span.firstChild!, 1);
    r2.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r2);
    return;
  }

  // Wrap the selection contents.
  const contents = range.extractContents();
  const span = makeSpan(patch);
  span.appendChild(contents);
  range.insertNode(span);
  // Re-select inside the span.
  const r2 = document.createRange();
  r2.selectNodeContents(span);
  sel.removeAllRanges();
  sel.addRange(r2);
}

export function toggleBold() { applyStyle({ bold: !readActive().bold }); }
export function toggleItalic() { applyStyle({ italic: !readActive().italic }); }
export function toggleUnderline() { applyStyle({ underline: !readActive().underline }); }
export function toggleStrike() { applyStyle({ strike: !readActive().strike }); }

export function setAlign(align: "left" | "center" | "right" | "justify") {
  // Alignment goes on the block, not an inline span.
  const sel = window.getSelection();
  if (!sel) return;
  const range = editableRange(sel);
  if (!range) return;
  const block = nearestBlock(range.startContainer);
  if (!block) return;
  (block as HTMLElement).style.textAlign = align;
}

function makeSpan(patch: Partial<StyleAttrs>): HTMLSpanElement {
  const span = document.createElement("span");
  const attrs = patch as StyleAttrs;
  span.setAttribute("data-bw-style", attrsToSource(attrs));
  const style = attrsToInlineStyle(attrs);
  if (style) span.setAttribute("style", style);
  return span;
}

function isInEditable(node: Node): boolean {
  let n: Node | null = node;
  while (n) {
    if (n.nodeType === Node.ELEMENT_NODE && (n as Element).classList?.contains("bw-editable")) return true;
    n = n.parentNode;
  }
  return false;
}

function nearestBlock(node: Node): Element | null {
  let n: Node | null = node;
  while (n && n.parentNode) {
    const p = n.parentNode as Element;
    if (p.classList?.contains("bw-editable")) return n as Element;
    n = p;
  }
  return null;
}

/** Read merged style attrs of the closest span ancestor of the caret. */
export function readActive(): StyleAttrs {
  const sel = window.getSelection();
  if (!sel) return {};
  const range = editableRange(sel);
  if (!range) return {};
  let n: Node | null = range.startContainer;
  while (n) {
    if (n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName === "SPAN") {
      const data = (n as Element).getAttribute("data-bw-style");
      if (data) return parseAttrs(data);
    }
    n = n.parentNode;
  }
  return {};
}

function editableRange(selection: Selection): Range | undefined {
  if (selection.rangeCount > 0) {
    const current = selection.getRangeAt(0);
    if (isInEditable(current.commonAncestorContainer)) return current;
  }
  if (!lastEditableRange || !lastEditableRange.commonAncestorContainer.isConnected) return undefined;
  selection.removeAllRanges();
  selection.addRange(lastEditableRange);
  return lastEditableRange;
}
