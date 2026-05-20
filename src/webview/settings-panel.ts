/**
 * Settings panel — edits document front matter (page size, margins, fonts).
 *
 * Renders a modal-ish overlay. On change, posts {type:"settings", patch:{...}}
 * to the host, which merges into FM and rewrites the document.
 *
 * The panel is stateless: it reads current values from CSS custom properties
 * (which mirror current FM) every time it opens.
 */
import { post } from "./message";

const PAGE_SIZES = ["A4", "A5", "Letter", "Legal"];
const FONTS = [
  "Georgia", "Times New Roman", "Arial", "Helvetica",
  "Verdana", "Courier New", "Cambria", "Calibri",
];

export function openSettings(): void {
  closeSettings();
  const overlay = document.createElement("div");
  overlay.id = "bw-settings-overlay";
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeSettings();
  });

  const panel = document.createElement("div");
  panel.id = "bw-settings";
  panel.addEventListener("click", (e) => e.stopPropagation());
  panel.innerHTML = `
    <h2>Document Settings</h2>
    <div class="bw-row"><label>Page size</label>
      <select id="bw-s-pageSize">${PAGE_SIZES.map(s => `<option value="${s}">${s}</option>`).join("")}</select>
    </div>
    <div class="bw-row"><label>Margins (top/bottom)</label>
      <input id="bw-s-marginTB" type="text" placeholder="72 or 1in">
    </div>
    <div class="bw-row"><label>Margins (left/right)</label>
      <input id="bw-s-marginLR" type="text" placeholder="72 or 1in">
    </div>
    <div class="bw-row"><label>Body font</label>
      <select id="bw-s-bodyFont">${FONTS.map(s => `<option value="${s}">${s}</option>`).join("")}</select>
    </div>
    <div class="bw-row"><label>Header font</label>
      <select id="bw-s-headerFont">${FONTS.map(s => `<option value="${s}">${s}</option>`).join("")}</select>
    </div>
    <div class="bw-row"><label>Body size (pt)</label>
      <input id="bw-s-bodyFontSize" type="number" min="6" max="72" step="0.5">
    </div>
    <div class="bw-row"><label>Header size (pt)</label>
      <input id="bw-s-headerFontSize" type="number" min="6" max="144" step="0.5">
    </div>
    <div class="bw-row"><label>Line height factor</label>
      <input id="bw-s-lineHeightFactor" type="number" min="1" max="3" step="0.05">
    </div>
    <div class="bw-row"><label>Paragraph indent (em)</label>
      <input id="bw-s-paragraphIndent" type="number" min="0" max="5" step="0.25">
    </div>
    <div class="bw-actions">
      <button id="bw-s-cancel" type="button">Close</button>
      <button id="bw-s-apply" type="button" class="primary">Apply</button>
    </div>
  `;
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  // Populate current values from CSS.
  const cs = getComputedStyle(document.documentElement);
  const get = (id: string) => panel.querySelector("#" + id) as HTMLInputElement | HTMLSelectElement;
  const pageW = parseFloat(cs.getPropertyValue("--bw-page-width"));
  if (pageW > 800) (get("bw-s-pageSize") as HTMLSelectElement).value = "Letter";
  // Detect Legal by height.
  const pageH = parseFloat(cs.getPropertyValue("--bw-page-height"));
  if (pageH > 1200) (get("bw-s-pageSize") as HTMLSelectElement).value = "Legal";
  else if (pageH < 900) (get("bw-s-pageSize") as HTMLSelectElement).value = "A5";

  (get("bw-s-marginTB") as HTMLInputElement).value = String(parseFloat(cs.getPropertyValue("--bw-margin-tb")) || 72);
  (get("bw-s-marginLR") as HTMLInputElement).value = String(parseFloat(cs.getPropertyValue("--bw-margin-lr")) || 72);
  const bodyFont = cs.getPropertyValue("--bw-body-font").replace(/['"]/g, "").trim();
  const hdrFont = cs.getPropertyValue("--bw-header-font").replace(/['"]/g, "").trim();
  (get("bw-s-bodyFont") as HTMLSelectElement).value = bodyFont || "Georgia";
  (get("bw-s-headerFont") as HTMLSelectElement).value = hdrFont || "Georgia";
  (get("bw-s-bodyFontSize") as HTMLInputElement).value = String(parseFloat(cs.getPropertyValue("--bw-body-font-size")) || 12);
  (get("bw-s-headerFontSize") as HTMLInputElement).value = String(parseFloat(cs.getPropertyValue("--bw-header-font-size")) || 14);
  const lh = parseFloat(cs.getPropertyValue("--bw-line-height"));
  const bs = parseFloat(cs.getPropertyValue("--bw-body-font-size"));
  (get("bw-s-lineHeightFactor") as HTMLInputElement).value = (bs > 0 ? (lh / bs).toFixed(2) : "1.5");
  (get("bw-s-paragraphIndent") as HTMLInputElement).value = String(parseFloat(cs.getPropertyValue("--bw-paragraph-indent")) || 0);

  panel.querySelector("#bw-s-cancel")!.addEventListener("click", closeSettings);
  panel.querySelector("#bw-s-apply")!.addEventListener("click", () => {
    const patch: Record<string, unknown> = {
      pageSize: (get("bw-s-pageSize") as HTMLSelectElement).value,
      marginTB: parseValue((get("bw-s-marginTB") as HTMLInputElement).value),
      marginLR: parseValue((get("bw-s-marginLR") as HTMLInputElement).value),
      bodyFont: (get("bw-s-bodyFont") as HTMLSelectElement).value,
      headerFont: (get("bw-s-headerFont") as HTMLSelectElement).value,
      bodyFontSize: parseFloat((get("bw-s-bodyFontSize") as HTMLInputElement).value),
      headerFontSize: parseFloat((get("bw-s-headerFontSize") as HTMLInputElement).value),
      lineHeightFactor: parseFloat((get("bw-s-lineHeightFactor") as HTMLInputElement).value),
      paragraphIndent: parseFloat((get("bw-s-paragraphIndent") as HTMLInputElement).value),
    };
    // Strip NaNs.
    for (const k of Object.keys(patch)) {
      const v = patch[k];
      if (typeof v === "number" && isNaN(v)) delete patch[k];
    }
    post({ type: "settings", patch });
    closeSettings();
  });
}

function parseValue(raw: string): string | number {
  const trimmed = raw.trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return parseFloat(trimmed);
  return trimmed;
}

function closeSettings() {
  const ex = document.getElementById("bw-settings-overlay");
  if (ex) ex.remove();
}
