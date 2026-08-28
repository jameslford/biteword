import * as vscode from "vscode";
import { parseSource } from "./format/parse";
import { BiteWordTheme, themeToCss } from "./theme-config";

export interface RenderSource {
  uri: vscode.Uri;
  text: string;
}

export interface RenderResult {
  html: string;
  css: string;
}

export function renderSources(
  sources: RenderSource[],
  theme: BiteWordTheme,
  resolveImage?: (sourceUri: vscode.Uri, href: string) => string
): RenderResult {
  const sections = sources.map((source, index) => {
    const parsed = parseSource(source.text, {
      resolveImage: resolveImage ? href => resolveImage(source.uri, href) : undefined,
    });
    const boundary = index === 0 ? "" : '<div class="bw-page-break" aria-hidden="true"></div>';
    return `${boundary}<section class="bw-source" data-source="${escapeAttribute(source.uri.toString())}">${parsed.html}</section>`;
  });
  return { html: sections.join("\n"), css: themeToCss(theme) };
}

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"]/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[character] as string));
}