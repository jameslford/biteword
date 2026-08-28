import { onHostMessage, post, log, HostMessage } from "./message";
import { serializeBody } from "../format/serialize";
import { captureCaret, restoreCaret } from "./caret";
import { paginate } from "./paginate";
import {
  applyStyle,
  setAlign,
  toggleBold,
  toggleItalic,
  toggleStrike,
  toggleUnderline,
} from "./selection-style";

const PAGES_ROOT = () => document.getElementById("pages") as HTMLElement;
const DOC_STYLE = () => document.getElementById("bw-doc-style") as HTMLStyleElement;

let suppressNextInput = false;
let editDebounce: number | undefined;
let repaginateDebounce: number | undefined;
let lastEmittedSource = "";

/** Hidden measurement container, recreated per pagination pass. */
function createMeasurer(widthPx: number): { container: HTMLElement; measure: (el: HTMLElement) => HTMLElement; dispose: () => void } {
  const wrap = document.createElement("div");
  wrap.style.position = "absolute";
  wrap.style.left = "-99999px";
  wrap.style.top = "0";
  wrap.style.visibility = "hidden";
  wrap.style.width = widthPx + "px";
  wrap.style.boxSizing = "content-box";
  wrap.className = "bw-editable bw-measure";
  // Inherit document styling.
  wrap.style.padding = "0";
  document.body.appendChild(wrap);
  return {
    container: wrap,
    measure: (el: HTMLElement) => {
      wrap.innerHTML = "";
      wrap.appendChild(el);
      return el;
    },
    dispose: () => { wrap.remove(); },
  };
}

function readSettingsFromCss(): { innerW: number; innerH: number; pageW: number; pageH: number; mTB: number; mLR: number } {
  const cs = getComputedStyle(document.documentElement);
  const px = (v: string, fb: number) => {
    const n = parseFloat(v);
    return isNaN(n) ? fb : n;
  };
  const pageW = px(cs.getPropertyValue("--bw-page-width"), 794);
  const pageH = px(cs.getPropertyValue("--bw-page-height"), 1123);
  const mTB = px(cs.getPropertyValue("--bw-margin-tb"), 72);
  const mLR = px(cs.getPropertyValue("--bw-margin-lr"), 72);
  return { innerW: pageW - 2 * mLR, innerH: pageH - 2 * mTB, pageW, pageH, mTB, mLR };
}

/** Render parsed HTML into a fresh, paginated set of editable pages. */
function applyContent(html: string, css: string, preserveCaret: boolean) {
  const pagesRoot = PAGES_ROOT();
  DOC_STYLE().textContent = css;

  const oldPages = Array.from(pagesRoot.querySelectorAll<HTMLElement>(".bw-editable"));
  const snap = preserveCaret ? captureCaret(oldPages) : null;

  // Parse HTML into a temporary container so we can extract top-level blocks.
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const blocks = Array.from(tmp.children) as HTMLElement[];
  if (blocks.length === 0) {
    blocks.push(document.createElement("p"));
  }

  const settings = readSettingsFromCss();
  const m = createMeasurer(settings.innerW);
  let pages: HTMLElement[][];
  try {
    pages = paginate(blocks, { pageHeightPx: settings.innerH, pageWidthPx: settings.innerW }, m.measure);
  } finally {
    m.dispose();
  }

  suppressNextInput = true;
  pagesRoot.innerHTML = "";
  for (const pageBlocks of pages) {
    const pageEl = document.createElement("div");
    pageEl.className = "bw-page";
    const editable = document.createElement("div");
    editable.className = "bw-editable";
    editable.setAttribute("contenteditable", "true");
    editable.setAttribute("spellcheck", "true");
    for (const b of pageBlocks) editable.appendChild(b);
    pageEl.appendChild(editable);
    pagesRoot.appendChild(pageEl);
  }
  if (pagesRoot.children.length === 0) {
    // Always at least one editable page so user can type.
    const pageEl = document.createElement("div");
    pageEl.className = "bw-page";
    const editable = document.createElement("div");
    editable.className = "bw-editable";
    editable.setAttribute("contenteditable", "true");
    editable.appendChild(document.createElement("p"));
    pageEl.appendChild(editable);
    pagesRoot.appendChild(pageEl);
  }

  if (preserveCaret) {
    const newPages = Array.from(pagesRoot.querySelectorAll<HTMLElement>(".bw-editable"));
    restoreCaret(newPages, snap);
  }
}

/** Concatenate all editable page contents into a single virtual root for serialization. */
function flatBlocksRoot(): HTMLElement {
  const root = document.createElement("div");
  const editables = document.querySelectorAll<HTMLElement>(".bw-editable");
  editables.forEach((ed) => {
    Array.from(ed.children).forEach((c) => root.appendChild(c.cloneNode(true)));
  });
  return root;
}

function emitEdit() {
  editDebounce = undefined;
  let source: string;
  try {
    source = serializeBody(flatBlocksRoot());
  } catch (err) {
    log("error", "serialize failed:", err);
    return;
  }
  if (source === lastEmittedSource) return;
  lastEmittedSource = source;
  post({ type: "edit", text: source });
}

function scheduleRepaginate() {
  if (repaginateDebounce !== undefined) window.clearTimeout(repaginateDebounce);
  repaginateDebounce = window.setTimeout(() => {
    repaginateDebounce = undefined;
    repaginateInPlace();
  }, 250);
}

/** Re-paginate without going through the host. Preserves caret. */
function repaginateInPlace() {
  const root = flatBlocksRoot();
  const html = root.innerHTML;
  const css = DOC_STYLE().textContent || "";
  applyContent(html, css, true);
}

function handleInput() {
  if (suppressNextInput) {
    suppressNextInput = false;
    return;
  }
  if (editDebounce !== undefined) window.clearTimeout(editDebounce);
  editDebounce = window.setTimeout(emitEdit, 150);
  scheduleRepaginate();
}

function onHost(msg: HostMessage) {
  switch (msg.type) {
    case "init":
      lastEmittedSource = "";
      applyContent(msg.html, msg.css, false);
      return;
    case "update":
      // External edit: replace and preserve caret.
      lastEmittedSource = "";
      applyContent(msg.html, msg.css, true);
      return;
    case "command":
      if (msg.name === "print") window.print();
      else if (msg.name === "format" && msg.action) applyFormat(msg.action, msg.value);
      return;
  }
}

function applyFormat(action: string, value?: string | number) {
  if (action === "bold") toggleBold();
  else if (action === "italic") toggleItalic();
  else if (action === "underline") toggleUnderline();
  else if (action === "strike") toggleStrike();
  else if (action === "font" && typeof value === "string") applyStyle({ font: value });
  else if (action === "size" && typeof value === "number") applyStyle({ size: value });
  else if (action === "color" && typeof value === "string") applyStyle({ color: value });
  else if (action === "bgcolor" && typeof value === "string") applyStyle({ bgcolor: value });
  else if (action === "align" && (value === "left" || value === "center" || value === "right" || value === "justify")) setAlign(value);
  else return;
  if (editDebounce !== undefined) window.clearTimeout(editDebounce);
  editDebounce = window.setTimeout(emitEdit, 50);
  scheduleRepaginate();
}

function registerKeyboardShortcuts() {
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const action = event.key.toLowerCase();
    if (action !== "b" && action !== "i" && action !== "u") return;
    event.preventDefault();
    applyFormat(action === "b" ? "bold" : action === "i" ? "italic" : "underline");
  });
}

function boot() {
  registerKeyboardShortcuts();
  PAGES_ROOT().addEventListener("input", handleInput, true);
  onHostMessage(onHost);
  post({ type: "ready" });
}

boot();
