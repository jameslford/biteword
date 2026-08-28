import * as vscode from "vscode";
import { load } from "js-yaml";
import { PAGE_SIZES } from "./enums";
import { lengthToPx } from "./theme";

export const THEME_FILE = "biteword-theme.yml";
export const DEFAULT_THEME_SOURCE = `page:
  size: A4
  margins:
    top: 1in
    right: 1in
    bottom: 1in
    left: 1in

styles:
  body:
    fontFamily: Georgia
    fontSize: 12pt
    lineHeight: 1.5
  h1:
    fontFamily: Georgia
    fontSize: 24pt
    marginBottom: 18pt
  h2:
    fontSize: 18pt
    marginBottom: 12pt
  p:
    marginTop: 0
    marginBottom: 0.6em
`;

const STYLE_SELECTORS = [
  "body", "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "blockquote", "ul", "ol", "li", "pre", "code", "a", "hr", "img",
] as const;

const STYLE_PROPERTIES = {
  fontFamily: "font-family",
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontStyle: "font-style",
  lineHeight: "line-height",
  color: "color",
  backgroundColor: "background-color",
  textAlign: "text-align",
  textIndent: "text-indent",
  marginTop: "margin-top",
  marginRight: "margin-right",
  marginBottom: "margin-bottom",
  marginLeft: "margin-left",
  paddingTop: "padding-top",
  paddingRight: "padding-right",
  paddingBottom: "padding-bottom",
  paddingLeft: "padding-left",
  borderLeft: "border-left",
  breakBefore: "break-before",
  breakAfter: "break-after",
} as const;

type StyleSelector = typeof STYLE_SELECTORS[number];
type StyleProperty = keyof typeof STYLE_PROPERTIES;

export interface ThemePage {
  size: keyof typeof PAGE_SIZES;
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export type ElementStyle = Partial<Record<StyleProperty, string | number>>;

export interface BiteWordTheme {
  page: ThemePage;
  styles: Partial<Record<StyleSelector, ElementStyle>>;
}

export const DEFAULT_THEME: BiteWordTheme = {
  page: {
    size: "A4",
    margins: { top: 72, right: 72, bottom: 72, left: 72 },
  },
  styles: {
    body: { fontFamily: "Georgia", fontSize: "12pt", lineHeight: 1.5 },
    h1: { fontFamily: "Georgia", fontSize: "24pt", lineHeight: 1.2, marginTop: "0.6em", marginBottom: "0.3em" },
    h2: { fontFamily: "Georgia", fontSize: "18pt", lineHeight: 1.2, marginTop: "0.6em", marginBottom: "0.3em" },
    h3: { fontFamily: "Georgia", fontSize: "15pt", lineHeight: 1.2, marginTop: "0.6em", marginBottom: "0.3em" },
    p: { marginTop: 0, marginBottom: "0.6em" },
  },
};

export async function loadTheme(uri: vscode.Uri | undefined): Promise<BiteWordTheme> {
  if (!uri) return DEFAULT_THEME;
  const bytes = await vscode.workspace.fs.readFile(uri);
  return parseTheme(new TextDecoder().decode(bytes));
}

export function parseTheme(source: string): BiteWordTheme {
  if (!source.trim()) return DEFAULT_THEME;
  const value = load(source);
  if (value === undefined || value === null) return DEFAULT_THEME;
  if (!isRecord(value)) throw new Error("Theme must be a YAML object.");

  const pageInput = isRecord(value.page) ? value.page : {};
  const size = typeof pageInput.size === "string" && pageInput.size in PAGE_SIZES
    ? pageInput.size as keyof typeof PAGE_SIZES
    : DEFAULT_THEME.page.size;
  const marginInput = isRecord(pageInput.margins) ? pageInput.margins : {};
  const margins = {
    top: lengthToPx(asLength(marginInput.top), DEFAULT_THEME.page.margins.top),
    right: lengthToPx(asLength(marginInput.right), DEFAULT_THEME.page.margins.right),
    bottom: lengthToPx(asLength(marginInput.bottom), DEFAULT_THEME.page.margins.bottom),
    left: lengthToPx(asLength(marginInput.left), DEFAULT_THEME.page.margins.left),
  };

  const styles: BiteWordTheme["styles"] = { ...DEFAULT_THEME.styles };
  if (value.styles !== undefined) {
    if (!isRecord(value.styles)) throw new Error("Theme styles must be a YAML object.");
    for (const [selector, rawStyle] of Object.entries(value.styles)) {
      if (!STYLE_SELECTORS.includes(selector as StyleSelector)) {
        throw new Error(`Unsupported theme selector: ${selector}`);
      }
      if (!isRecord(rawStyle)) throw new Error(`Style ${selector} must be a YAML object.`);
      const style: ElementStyle = {};
      for (const [property, rawValue] of Object.entries(rawStyle)) {
        if (!(property in STYLE_PROPERTIES)) {
          throw new Error(`Unsupported style property: ${selector}.${property}`);
        }
        if ((typeof rawValue !== "string" && typeof rawValue !== "number") || !isSafeCssValue(rawValue)) {
          throw new Error(`Invalid style value: ${selector}.${property}`);
        }
        style[property as StyleProperty] = rawValue;
      }
      styles[selector as StyleSelector] = {
        ...(styles[selector as StyleSelector] || {}),
        ...style,
      };
    }
  }

  return { page: { size, margins }, styles };
}

export function themeToCss(theme: BiteWordTheme): string {
  const layout = PAGE_SIZES[theme.page.size];
  const { top, right, bottom, left } = theme.page.margins;
  const rules = Object.entries(theme.styles).map(([selector, style]) => {
    const target = selector === "body" ? ".bw-content" : `.bw-content ${selector}`;
    const declarations = Object.entries(style || {}).map(([property, value]) => {
      const cssProperty = STYLE_PROPERTIES[property as StyleProperty];
      const cssValue = typeof value === "number" && property !== "lineHeight" && property !== "fontWeight"
        ? `${value}px`
        : String(value);
      return `${cssProperty}:${cssValue}`;
    }).join(";");
    return `${target}{${declarations}}`;
  }).join("\n");

  return `:root {
  --bw-page-width: ${layout.width}px;
  --bw-page-height: ${layout.height}px;
  --bw-page-inner-width: ${layout.width - left - right}px;
  --bw-page-inner-height: ${layout.height - top - bottom}px;
  --bw-margin-top: ${top}px;
  --bw-margin-right: ${right}px;
  --bw-margin-bottom: ${bottom}px;
  --bw-margin-left: ${left}px;
}
${rules}`;
}

function asLength(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeCssValue(value: string | number): boolean {
  return typeof value === "number" || !/[{};]/.test(value);
}