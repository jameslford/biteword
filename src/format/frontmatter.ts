import matter from "gray-matter";

export interface FrontMatterResult {
  data: Record<string, unknown>;
  body: string;
  hadFrontMatter: boolean;
}

export function parseFrontMatter(source: string): FrontMatterResult {
  try {
    const parsed = matter(source);
    const hadFrontMatter = /^---\s*\n/.test(source);
    return {
      data: (parsed.data as Record<string, unknown>) || {},
      body: parsed.content,
      hadFrontMatter,
    };
  } catch (e) {
    // Malformed YAML — treat as no front matter rather than failing the whole render.
    return { data: {}, body: source, hadFrontMatter: false };
  }
}

export function stringifyFrontMatter(data: Record<string, unknown>, body: string): string {
  if (!data || Object.keys(data).length === 0) {
    return body;
  }
  return matter.stringify(body, data as any);
}
