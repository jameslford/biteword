import { marked } from "marked";
import { parseFrontMatter } from "./frontmatter";
import { preprocessStyleSpans } from "./style-spans";
import { DocSettings, mergeSettings } from "../theme";

marked.setOptions({
  gfm: true,
  breaks: false,
  mangle: false,
  headerIds: false,
} as any);

export interface ParseResult {
  html: string;
  settings: DocSettings;
  bodySource: string;
}

export function parseSource(source: string): ParseResult {
  const { data, body } = parseFrontMatter(source);
  const preprocessed = preprocessStyleSpans(body);
  const html = marked.parse(preprocessed) as string;
  return {
    html,
    settings: mergeSettings(data),
    bodySource: body,
  };
}
