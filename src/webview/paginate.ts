/**
 * Browser-side pagination.
 *
 * Takes a flat list of top-level block elements and distributes them across
 * fixed-height "pages". Paragraphs and blockquotes are split between visual
 * lines when they don't fit; lists are split between <li> children; atomic
 * blocks (images, tables, pre) move whole to the next page when possible.
 *
 * Runs entirely in the webview (which is a real browser, so all measurements
 * are accurate without any layout engine emulation).
 */

export interface PaginateOptions {
  pageHeightPx: number;   // inner height (excludes top/bottom padding)
  pageWidthPx: number;    // inner width  (excludes left/right padding)
}

const SPLITTABLE = new Set(["P", "BLOCKQUOTE", "UL", "OL"]);

export function paginate(
  blocks: HTMLElement[],
  opts: PaginateOptions,
  measure: (el: HTMLElement) => HTMLElement
): HTMLElement[][] {
  const pages: HTMLElement[][] = [];
  let queue: HTMLElement[] = blocks.slice();
  let safety = 5000;

  while (queue.length > 0 && safety-- > 0) {
    const page: HTMLElement[] = [];
    let remaining = opts.pageHeightPx;

    while (queue.length > 0) {
      const el = queue[0];
      if (el.classList.contains("bw-page-break")) {
        queue.shift();
        if (page.length > 0) break;
        continue;
      }
      const measured = measure(el.cloneNode(true) as HTMLElement);
      const h = measured.getBoundingClientRect().height;

      if (h <= remaining) {
        page.push(queue.shift()!);
        remaining -= h;
        continue;
      }

      if (page.length === 0 && !SPLITTABLE.has(el.tagName)) {
        // Atomic block taller than a whole page — let it overflow.
        page.push(queue.shift()!);
        break;
      }

      if (!SPLITTABLE.has(el.tagName)) {
        // Move whole to next page.
        break;
      }

      // Try to split.
      const split = splitElement(el, remaining, measure);
      if (!split) {
        // Couldn't split — push to next page.
        break;
      }
      const [first, rest] = split;
      if (first) page.push(first);
      queue[0] = rest;
      break;
    }

    pages.push(page);
  }

  if (pages.length === 0) pages.push([]);
  return pages;
}

/**
 * Split a splittable block so its first part fits in `remaining` px.
 * Returns [firstPart | null, remainder]. The remainder is what should be
 * placed on the next page.
 */
function splitElement(
  el: HTMLElement,
  remaining: number,
  measure: (el: HTMLElement) => HTMLElement
): [HTMLElement | null, HTMLElement] | null {
  if (el.tagName === "UL" || el.tagName === "OL") {
    return splitList(el, remaining, measure);
  }
  return splitTextBlock(el, remaining, measure);
}

/** Split a UL/OL between <li> children that fit. */
function splitList(
  el: HTMLElement,
  remaining: number,
  measure: (el: HTMLElement) => HTMLElement
): [HTMLElement | null, HTMLElement] | null {
  const items = Array.from(el.children) as HTMLElement[];
  if (items.length === 0) return null;
  const firstPart = el.cloneNode(false) as HTMLElement;
  const restPart = el.cloneNode(false) as HTMLElement;
  let used = 0;
  let i = 0;
  for (; i < items.length; i++) {
    const m = measure(items[i].cloneNode(true) as HTMLElement);
    const h = m.getBoundingClientRect().height;
    if (used + h > remaining) break;
    firstPart.appendChild(items[i].cloneNode(true));
    used += h;
  }
  if (i === 0) {
    // No items fit — let the whole list go to next page.
    return null;
  }
  for (; i < items.length; i++) restPart.appendChild(items[i].cloneNode(true));
  if (restPart.children.length === 0) {
    return [firstPart, restPart]; // empty remainder still returned; caller handles
  }
  return [firstPart, restPart];
}

/** Split a P/BLOCKQUOTE between visual lines using Range.getClientRects. */
function splitTextBlock(
  el: HTMLElement,
  remaining: number,
  measure: (el: HTMLElement) => HTMLElement
): [HTMLElement | null, HTMLElement] | null {
  const probe = measure(el.cloneNode(true) as HTMLElement);
  const probeRect = probe.getBoundingClientRect();
  if (probeRect.height === 0) return null;

  // Walk text nodes and find the offset whose top-relative bottom > remaining.
  const textNodes = collectTextNodes(probe);
  if (textNodes.length === 0) return null;

  const range = probe.ownerDocument.createRange();
  let lastFitNode: Text | null = null;
  let lastFitOffset = 0;
  let found = false;

  for (const tn of textNodes) {
    const len = tn.length;
    // Binary search for the largest offset whose rect bottom fits.
    let lo = 0, hi = len;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      range.setStart(tn, 0);
      range.setEnd(tn, mid);
      const rects = range.getClientRects();
      const last = rects[rects.length - 1];
      if (!last) { lo = mid; continue; }
      const bottomRel = last.bottom - probeRect.top;
      if (bottomRel <= remaining) lo = mid;
      else hi = mid - 1;
    }
    if (lo > 0) {
      lastFitNode = tn;
      lastFitOffset = lo;
    }
    // Check whether the next char overflows.
    range.setStart(tn, lo);
    range.setEnd(tn, Math.min(lo + 1, len));
    const rects = range.getClientRects();
    const last = rects[rects.length - 1];
    if (last && last.bottom - probeRect.top > remaining) {
      found = true;
      break;
    }
    if (lo < len) {
      found = true;
      break;
    }
    // Whole text node fit so far; continue.
  }

  if (!found || !lastFitNode) {
    // Either everything fit (shouldn't happen, caller already checked) or
    // the very first character overflows. Defer to next page.
    return null;
  }

  // Back up to the previous word boundary inside lastFitNode.
  const text = lastFitNode.data;
  let cut = lastFitOffset;
  while (cut > 0 && !/\s/.test(text[cut - 1])) cut--;
  if (cut === 0) {
    // No word boundary in this node — try the previous text node's end.
    // For MVP, fall back to character-level cut.
    cut = lastFitOffset;
  }

  return splitAtTextOffset(el, lastFitNode, cut, probe);
}

function collectTextNodes(root: Node): Text[] {
  const out: Text[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      if ((n as Text).length > 0) out.push(n as Text);
      return;
    }
    for (const c of Array.from(n.childNodes)) walk(c);
  };
  walk(root);
  return out;
}

/** Clone `original`, but cut at the position corresponding to `probeNode`+`offset`
 *  in the probe tree. We locate the equivalent node in the original by walking
 *  text nodes in document order with the same index. */
function splitAtTextOffset(
  original: HTMLElement,
  probeNode: Text,
  offset: number,
  probe: HTMLElement
): [HTMLElement, HTMLElement] {
  const probeTexts = collectTextNodes(probe);
  const idx = probeTexts.indexOf(probeNode);
  const origTexts = collectTextNodes(original);
  const target = origTexts[idx];
  if (!target) {
    // Fallback: return original as second half, nothing as first.
    return [original.cloneNode(false) as HTMLElement, original.cloneNode(true) as HTMLElement];
  }

  const firstPart = original.cloneNode(false) as HTMLElement;
  const restPart = original.cloneNode(false) as HTMLElement;

  // Walk original tree and split at `target`+`offset`.
  let phase: "first" | "split" | "rest" = "first";

  const cloneInto = (src: Node, dst: Node) => {
    for (const child of Array.from(src.childNodes)) {
      if (phase === "rest") {
        dst.appendChild(child.cloneNode(true));
        continue;
      }
      if (child === target) {
        const t = child as Text;
        const left = t.data.slice(0, offset);
        const right = t.data.slice(offset);
        if (left) firstPart.appendChild(document.createTextNode(left));
        // We need to attach the `right` half to restPart's mirror of the
        // current ancestor chain. Easier: switch to copying via parallel
        // tree-walk. For MVP, we flatten: everything from target onward goes
        // into the top-level of restPart, preserving inline elements is
        // skipped (it'll re-flow as plain text inside the rest paragraph).
        if (right) restPart.appendChild(document.createTextNode(right));
        phase = "rest";
        // After the split point, append all subsequent siblings to restPart.
        continue;
      }
      if (child.nodeType === Node.TEXT_NODE) {
        if (phase === "first") {
          firstPart.appendChild(child.cloneNode(true));
        }
        continue;
      }
      // Element node.
      const el = child as HTMLElement;
      if (containsNode(el, target)) {
        // Recurse: place the partially-split element into firstPart.
        const inlineClone = el.cloneNode(false) as HTMLElement;
        firstPart.appendChild(inlineClone);
        cloneInto(el, inlineClone);
        // After return, phase may be "rest". Any siblings after this go to restPart.
      } else if (phase === "first") {
        firstPart.appendChild(el.cloneNode(true));
      } else {
        restPart.appendChild(el.cloneNode(true));
      }
    }
  };

  cloneInto(original, firstPart);
  return [firstPart, restPart];
}

function containsNode(parent: Node, child: Node): boolean {
  // Node.contains exists but TS DOM lib types are fine.
  return parent.contains(child);
}
