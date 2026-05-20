/**
 * Caret preservation across re-pagination.
 *
 * Caret is captured as a (flatBlockIndex, textOffset) where flatBlockIndex
 * is the index of the containing top-level block among ALL top-level blocks
 * across ALL page containers (in document order), and textOffset is the
 * character offset within that block's concatenated text.
 */

export interface CaretSnapshot {
  flatBlockIndex: number;
  offset: number;
}

export function captureCaret(pages: HTMLElement[]): CaretSnapshot | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  const container = range.startContainer;

  let pageIdx = -1;
  for (let i = 0; i < pages.length; i++) {
    if (pages[i].contains(container)) { pageIdx = i; break; }
  }
  if (pageIdx === -1) return null;

  const page = pages[pageIdx];
  let node: Node | null = container;
  while (node && node.parentNode !== page) node = node.parentNode;
  if (!node) return null;

  const blockInPage = Array.from(page.children).indexOf(node as Element);
  if (blockInPage === -1) return null;

  let flatIndex = blockInPage;
  for (let i = 0; i < pageIdx; i++) flatIndex += pages[i].children.length;

  const offset = textOffsetWithin(node as Element, container, range.startOffset);
  return { flatBlockIndex: flatIndex, offset };
}

export function restoreCaret(pages: HTMLElement[], snap: CaretSnapshot | null): void {
  if (!snap) return;
  let remaining = snap.flatBlockIndex;
  let block: Element | null = null;
  for (const page of pages) {
    if (remaining < page.children.length) {
      block = page.children[remaining];
      break;
    }
    remaining -= page.children.length;
  }
  if (!block) {
    const lastPage = pages[pages.length - 1];
    if (!lastPage || lastPage.children.length === 0) return;
    block = lastPage.children[lastPage.children.length - 1];
  }
  const target = locateOffset(block, snap.offset);
  if (!target) return;
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.setStart(target.node, target.offset);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
  (block as HTMLElement).scrollIntoView({ block: "nearest", inline: "nearest" });
}

function textOffsetWithin(block: Element, target: Node, targetOffset: number): number {
  let acc = 0;
  let done = false;
  const walk = (n: Node) => {
    if (done) return;
    if (n === target) {
      if (target.nodeType === Node.TEXT_NODE) {
        acc += targetOffset;
      } else {
        for (let i = 0; i < targetOffset; i++) {
          acc += (target.childNodes[i]?.textContent || "").length;
        }
      }
      done = true;
      return;
    }
    if (n.nodeType === Node.TEXT_NODE) {
      acc += (n.textContent || "").length;
      return;
    }
    for (const c of Array.from(n.childNodes)) walk(c);
  };
  walk(block);
  return acc;
}

function locateOffset(block: Element, offset: number): { node: Node; offset: number } | null {
  let remaining = offset;
  let result: { node: Node; offset: number } | null = null;
  const walk = (n: Node): boolean => {
    if (result) return true;
    if (n.nodeType === Node.TEXT_NODE) {
      const len = (n.textContent || "").length;
      if (remaining <= len) {
        result = { node: n, offset: remaining };
        return true;
      }
      remaining -= len;
      return false;
    }
    for (const c of Array.from(n.childNodes)) {
      if (walk(c)) return true;
    }
    return false;
  };
  walk(block);
  if (!result) {
    return { node: block, offset: block.childNodes.length };
  }
  return result;
}
