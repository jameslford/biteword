import matter from "gray-matter";
import { DocSettings, DocSettingsPartial, mergeSettings } from "../theme";

export interface FrontMatterResult {
  data: DocSettingsPartial;
  body: string;
  hadFrontMatter: boolean;
}

export function parseFrontMatter(source: string): FrontMatterResult {
  try {
    const parsed = matter(source);
    const hadFrontMatter = /^---\s*\n/.test(source);
    return {
      data: (parsed.data as DocSettingsPartial) || {},
      body: parsed.content,
      hadFrontMatter,
    };
  } catch (e) {
    // Malformed YAML — treat as no front matter rather than failing the whole render.
    return { data: {}, body: source, hadFrontMatter: false };
  }
}

export function stringifyFrontMatter(data: DocSettingsPartial, body: string): string {
  if (!data || Object.keys(data).length === 0) {
    return body;
  }
  return matter.stringify(body, data as any);
}

export function settingsFromSource(source: string): DocSettings {
  const { data } = parseFrontMatter(source);
  return mergeSettings(data);
}
