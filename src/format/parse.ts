import { marked } from "marked";
import { parseFrontMatter } from "./frontmatter";

marked.setOptions({
  gfm: true,
  breaks: false,
  mangle: false,
  headerIds: false,
} as any);

export interface ParseResult {
  html: string;
  bodySource: string;
}

export interface ParseOptions {
  resolveImage?: (href: string) => string;
}

export function parseSource(source: string, options: ParseOptions = {}): ParseResult {
  const { data, body } = parseFrontMatter(source);
  const renderer = new marked.Renderer();
  if (options.resolveImage) {
    renderer.image = (href, title, text) => {
      const resolved = href ? options.resolveImage!(href) : "";
      const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : "";
      return `<img src="${escapeAttribute(resolved)}" alt="${escapeAttribute(text)}"${titleAttribute}>`;
    };
  }
  const html = marked.parse(preserveBlankLines(body), { renderer }) as string;
  return {
    html,
    bodySource: body,
  };
}

/**
 * Markdown normally treats any run of blank lines as a single block boundary.
 * BiteWord gives each top-level blank source line physical height in preview.
 * Indented blank lines and fenced-code contents remain under Markdown's rules.
 */
export function preserveBlankLines(source: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  let fence: { marker: "`" | "~"; length: number } | undefined;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0] as "`" | "~";
      if (!fence) {
        fence = { marker, length: fenceMatch[1].length };
      } else if (marker === fence.marker && fenceMatch[1].length >= fence.length) {
        fence = undefined;
      }
      output.push(line);
      continue;
    }

    if (!fence && line.length === 0 && index < lines.length - 1) {
      output.push("", '<div class="bw-spacer" aria-hidden="true"></div>', "");
    } else {
      output.push(line);
    }
  }

  return output.join("\n");
}

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"]/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[character] as string));
}
