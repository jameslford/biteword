/**
 * Inline-styling toolbar.
 */
import {
  toggleBold, toggleItalic, toggleUnderline, toggleStrike,
  setAlign, applyStyle,
} from "./selection-style";
import { openSettings } from "./settings-panel";

export interface ToolbarHandlers {
  onFormat: () => void;
}

const FONTS = [
  "Georgia", "Times New Roman", "Arial", "Helvetica",
  "Verdana", "Courier New", "Cambria", "Calibri",
];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];

export function buildToolbar(root: HTMLElement, handlers: ToolbarHandlers): void {
  if (!root) return;
  root.innerHTML = "";
  root.className = "bw-toolbar";

  const wrap = (label: string, onClick: () => void, opts?: { title?: string; cls?: string }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bw-tb-btn " + (opts?.cls || "");
    btn.textContent = label;
    if (opts?.title) btn.title = opts.title;
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => { onClick(); handlers.onFormat(); });
    return btn;
  };

  const sep = () => {
    const s = document.createElement("span");
    s.className = "bw-tb-sep";
    return s;
  };

  const fontSel = document.createElement("select");
  fontSel.className = "bw-tb-select";
  fontSel.title = "Font";
  for (const f of FONTS) {
    const o = document.createElement("option");
    o.value = f; o.textContent = f;
    fontSel.appendChild(o);
  }
  fontSel.addEventListener("change", () => {
    applyStyle({ font: fontSel.value });
    handlers.onFormat();
  });

  const sizeSel = document.createElement("select");
  sizeSel.className = "bw-tb-select";
  sizeSel.title = "Size (pt)";
  for (const s of SIZES) {
    const o = document.createElement("option");
    o.value = String(s); o.textContent = String(s);
    sizeSel.appendChild(o);
  }
  sizeSel.value = "12";
  sizeSel.addEventListener("change", () => {
    applyStyle({ size: parseFloat(sizeSel.value) });
    handlers.onFormat();
  });

  const color = document.createElement("input");
  color.type = "color";
  color.className = "bw-tb-color";
  color.title = "Text color";
  color.value = "#000000";
  color.addEventListener("change", () => {
    applyStyle({ color: color.value });
    handlers.onFormat();
  });

  const bg = document.createElement("input");
  bg.type = "color";
  bg.className = "bw-tb-color";
  bg.title = "Highlight color";
  bg.value = "#ffff00";
  bg.addEventListener("change", () => {
    applyStyle({ bgcolor: bg.value });
    handlers.onFormat();
  });

  root.appendChild(fontSel);
  root.appendChild(sizeSel);
  root.appendChild(sep());
  root.appendChild(wrap("B", toggleBold, { title: "Bold (Ctrl/Cmd+B)", cls: "bw-tb-bold" }));
  root.appendChild(wrap("I", toggleItalic, { title: "Italic (Ctrl/Cmd+I)", cls: "bw-tb-italic" }));
  root.appendChild(wrap("U", toggleUnderline, { title: "Underline (Ctrl/Cmd+U)", cls: "bw-tb-underline" }));
  root.appendChild(wrap("S", toggleStrike, { title: "Strikethrough", cls: "bw-tb-strike" }));
  root.appendChild(sep());
  root.appendChild(color);
  root.appendChild(bg);
  root.appendChild(sep());
  root.appendChild(wrap("⇤", () => setAlign("left"), { title: "Align left" }));
  root.appendChild(wrap("≡", () => setAlign("center"), { title: "Align center" }));
  root.appendChild(wrap("⇥", () => setAlign("right"), { title: "Align right" }));
  root.appendChild(wrap("☰", () => setAlign("justify"), { title: "Justify" }));
  root.appendChild(sep());
  const settingsBtn = document.createElement("button");
  settingsBtn.type = "button";
  settingsBtn.className = "bw-tb-btn";
  settingsBtn.textContent = "⚙ Settings";
  settingsBtn.title = "Document settings";
  settingsBtn.addEventListener("click", () => openSettings());
  root.appendChild(settingsBtn);

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === "b") { e.preventDefault(); toggleBold(); handlers.onFormat(); }
    else if (key === "i") { e.preventDefault(); toggleItalic(); handlers.onFormat(); }
    else if (key === "u") { e.preventDefault(); toggleUnderline(); handlers.onFormat(); }
  });
}
