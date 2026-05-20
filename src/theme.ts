import { FontFamily, FontSizes, PageLayout, PAGE_SIZES } from "./enums";

export interface DocSettings {
  pageSize: keyof typeof PAGE_SIZES;
  pageLayout: PageLayout;
  marginTB: number;
  marginLR: number;
  bodyFont: FontFamily;
  headerFont: FontFamily;
  bodyFontSize: number;
  headerFontSize: number;
  paragraphIndent: number;
  lineHeightFactor: number;
}

export interface DocSettingsPartial {
  pageSize?: string;
  marginTB?: number | string;
  marginLR?: number | string;
  bodyFont?: string;
  headerFont?: string;
  bodyFontSize?: number;
  headerFontSize?: number;
  paragraphIndent?: number;
  lineHeightFactor?: number;
}

export const DEFAULT_SETTINGS: DocSettings = {
  pageSize: "A4",
  pageLayout: PAGE_SIZES.A4,
  marginTB: 72,
  marginLR: 72,
  bodyFont: FontFamily.georgia,
  headerFont: FontFamily.georgia,
  bodyFontSize: FontSizes.medium,
  headerFontSize: FontSizes.large,
  paragraphIndent: 0,
  lineHeightFactor: 1.5,
};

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

export function mergeSettings(partial: DocSettingsPartial | undefined | null): DocSettings {
  const p = partial || {};
  const pageSizeKey = (p.pageSize && (PAGE_SIZES as any)[p.pageSize]) ? p.pageSize as keyof typeof PAGE_SIZES : DEFAULT_SETTINGS.pageSize;
  const pageLayout = PAGE_SIZES[pageSizeKey];
  return {
    pageSize: pageSizeKey,
    pageLayout,
    marginTB: lengthToPx(p.marginTB, DEFAULT_SETTINGS.marginTB),
    marginLR: lengthToPx(p.marginLR, DEFAULT_SETTINGS.marginLR),
    bodyFont: (p.bodyFont as FontFamily) || DEFAULT_SETTINGS.bodyFont,
    headerFont: (p.headerFont as FontFamily) || DEFAULT_SETTINGS.headerFont,
    bodyFontSize: typeof p.bodyFontSize === "number" ? p.bodyFontSize : DEFAULT_SETTINGS.bodyFontSize,
    headerFontSize: typeof p.headerFontSize === "number" ? p.headerFontSize : DEFAULT_SETTINGS.headerFontSize,
    paragraphIndent: typeof p.paragraphIndent === "number" ? p.paragraphIndent : DEFAULT_SETTINGS.paragraphIndent,
    lineHeightFactor: typeof p.lineHeightFactor === "number" ? p.lineHeightFactor : DEFAULT_SETTINGS.lineHeightFactor,
  };
}

export function settingsToCss(s: DocSettings): string {
  const innerWidth = s.pageLayout.width - s.marginLR * 2;
  const innerHeight = s.pageLayout.height - s.marginTB * 2;
  const lineHeight = s.bodyFontSize * s.lineHeightFactor;
  return `
:root {
  --bw-page-width: ${s.pageLayout.width}px;
  --bw-page-height: ${s.pageLayout.height}px;
  --bw-page-inner-width: ${innerWidth}px;
  --bw-page-inner-height: ${innerHeight}px;
  --bw-margin-tb: ${s.marginTB}px;
  --bw-margin-lr: ${s.marginLR}px;
  --bw-body-font: '${s.bodyFont}';
  --bw-header-font: '${s.headerFont}';
  --bw-body-font-size: ${s.bodyFontSize}pt;
  --bw-header-font-size: ${s.headerFontSize}pt;
  --bw-line-height: ${lineHeight}pt;
  --bw-paragraph-indent: ${s.paragraphIndent}em;
}
`;
}
