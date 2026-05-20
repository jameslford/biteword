/**
 * Canonicalize a .bw source file for diffing.
 *
 * - One sentence per line within paragraphs (semantic line breaks).
 * - Style-span attributes sorted into canonical order.
 * - Front matter keys sorted.
 * - Line endings normalized to \n.
 * - Trailing whitespace stripped.
 *
 * This is a pure text transform — it never goes through the DOM. It's used
 * by the git diff `textconv` driver, so it must be deterministic and fast.
 */

import { parseFrontMatter } from "./frontmatter";
import { parseAttrs, attrsToSource } from "./style-spans";

const SPAN_RE = /\[([^\[\]\n]+)\]\{([^{}\n]+)\}/g;
const SENTENCE_END = /([.?!])(["'\)\]]*)(\s+)(?=[A-Z"'\[(])/g;

// Common abbreviations that should NOT trigger a sentence break.
// Sentinel: replace with a tag before splitting, restore after.
const ABBREVS = [
  "Mr.", "Mrs.", "Ms.", "Dr.", "Prof.", "Sr.", "Jr.",
  "St.", "Ave.", "Blvd.", "Rd.",
  "e.g.", "i.e.", "etc.", "vs.", "viz.", "cf.",
  "U.S.", "U.K.", "U.N.", "E.U.",
];

export function canonicalize(source: string): string {
  const fm = parseFrontMatter(source);
  const body = canonicalizeBody(fm.body);
  if (!fm.hadFrontMatter) return body;
  const sortedFm = sortKeys(fm.data as Record<string, unknown>);
  const yaml = Object.entries(sortedFm)
    .map(([k, v]) => `${k}: ${formatYamlValue(v)}`)
    .join("\n");
  return `---\n${yaml}\n---\n\n${body}`;
}

function canonicalizeBody(body: string): string {
  const normalized = body.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "");
  const blocks = normalized.split(/\n{2,}/);
  return blocks
    .map(canonicalizeBlock)
    .filter((b) => b.length > 0)
    .join("\n\n") + (normalized.endsWith("\n") ? "\n" : "");
}

function canonicalizeBlock(block: string): string {
  // Canonicalize style spans inside the block first.
  const withSpans = block.replace(SPAN_RE, (_m, inner: string, raw: string) => {
    const attrs = parseAttrs(raw);
    return `[${inner}]{${attrsToSource(attrs)}}`;
  });

  // Don't sentence-split block constructs that have meaningful line structure.
  if (isStructuredBlock(withSpans)) return withSpans;

  // Flatten internal newlines (markdown ignores single newlines in paragraphs).
  const flat = withSpans.replace(/\n/g, " ").replace(/\s+/g, " ").trim();
  return splitSentences(flat).join("\n");
}

function isStructuredBlock(block: string): boolean {
  const first = block.trimStart();
  return (
    /^(\s*([-*+]|\d+\.)\s)/.test(first) || // list
    /^>\s/.test(first) ||                  // blockquote
    /^```/.test(first) ||                  // fenced code
    /^#{1,6}\s/.test(first) ||             // heading
    /^---\s*$/.test(first.trim()) ||       // hr
    /^\|.*\|/.test(first)                  // table
  );
}

function splitSentences(text: string): string[] {
  // Mask abbreviations.
  const masks: string[] = [];
  let masked = text;
  ABBREVS.forEach((abbr, i) => {
    const tag = `\u0001A${i}\u0001`;
    masks[i] = abbr;
    masked = masked.split(abbr).join(tag);
  });

  const parts: string[] = [];
  let last = 0;
  SENTENCE_END.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SENTENCE_END.exec(masked)) !== null) {
    const end = m.index + m[1].length + m[2].length;
    parts.push(masked.slice(last, end));
    last = end + m[3].length;
  }
  if (last < masked.length) parts.push(masked.slice(last));

  // Unmask.
  return parts.map((p) => {
    let out = p;
    masks.forEach((abbr, i) => {
      out = out.split(`\u0001A${i}\u0001`).join(abbr);
    });
    return out.trim();
  }).filter((p) => p.length > 0);
}

function sortKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(obj).sort()) out[k] = obj[k];
  return out;
}

function formatYamlValue(v: unknown): string {
  if (typeof v === "string") {
    return /[:#\s]/.test(v) ? JSON.stringify(v) : v;
  }
  return String(v);
}
