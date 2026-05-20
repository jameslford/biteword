import * as assert from "assert";
import { JSDOM } from "jsdom";
import { parseSource } from "../../format/parse";
import { serializeBody } from "../../format/serialize";
import { canonicalize } from "../../format/canonicalize";

function bodyDom(html: string): HTMLElement {
  const dom = new JSDOM(`<!doctype html><html><body><div id="root">${html}</div></body></html>`);
  // Expose DOM constants the serializer reads from the global scope.
  const w: any = dom.window;
  (global as any).Node = w.Node;
  (global as any).window = w;
  (global as any).document = w.document;
  return dom.window.document.getElementById("root") as HTMLElement;
}

function roundtrip(source: string): string {
  const html = parseSource(source).html;
  return serializeBody(bodyDom(html));
}

suite("Serializer round-trip", () => {
  test("plain paragraph", () => {
    const out = roundtrip("Hello world.\n");
    assert.match(out, /^Hello world\.\n?$/);
  });

  test("headers H1–H3", () => {
    const out = roundtrip("# A\n\n## B\n\n### C\n");
    assert.ok(out.includes("# A"));
    assert.ok(out.includes("## B"));
    assert.ok(out.includes("### C"));
  });

  test("bold and italic preserved as markdown", () => {
    const out = roundtrip("This is **bold** and *italic*.\n");
    assert.ok(/\*\*bold\*\*/.test(out));
    assert.ok(/\*italic\*/.test(out));
  });

  test("bracketed style span round-trips", () => {
    const src = "Look at [this]{bold color=#900 font=Georgia size=18} word.\n";
    const out = roundtrip(src);
    assert.ok(/\[this\]\{bold color=#900 font=Georgia size=18\}/.test(out), out);
  });

  test("unordered list", () => {
    const out = roundtrip("- one\n- two\n- three\n");
    assert.ok(out.includes("- one"));
    assert.ok(out.includes("- two"));
    assert.ok(out.includes("- three"));
  });

  test("ordered list", () => {
    const out = roundtrip("1. one\n2. two\n");
    assert.ok(out.includes("1. one"));
    assert.ok(out.includes("2. two"));
  });

  test("blockquote", () => {
    const out = roundtrip("> a quote\n");
    assert.ok(/^>\s+a quote/m.test(out));
  });

  test("fenced code", () => {
    const out = roundtrip("```js\nconst x = 1;\n```\n");
    assert.ok(out.includes("```js"));
    assert.ok(out.includes("const x = 1;"));
  });

  test("inline code", () => {
    const out = roundtrip("Use `foo()` here.\n");
    assert.ok(out.includes("`foo()`"));
  });

  test("link", () => {
    const out = roundtrip("[VS Code](https://code.visualstudio.com)\n");
    assert.ok(out.includes("[VS Code](https://code.visualstudio.com)"));
  });
});

suite("Canonicalizer", () => {
  test("splits sentences onto their own lines", () => {
    const out = canonicalize("Hello world. This is a sentence. And another one!\n");
    const lines = out.trim().split("\n");
    assert.strictEqual(lines.length, 3);
  });

  test("respects abbreviations", () => {
    const out = canonicalize("Dr. Smith arrived. He was late.\n");
    const lines = out.trim().split("\n");
    assert.strictEqual(lines.length, 2);
    assert.ok(lines[0].startsWith("Dr. Smith"));
  });

  test("does not split list items", () => {
    const out = canonicalize("- one. two.\n- three.\n");
    assert.ok(out.includes("- one. two."));
  });

  test("sorts style-span attributes", () => {
    const out = canonicalize("Hi [x]{size=12 bold color=#000 font=Inter}.\n");
    assert.ok(out.includes("[x]{bold color=#000 font=Inter size=12}"), out);
  });

  test("front matter keys are sorted", () => {
    const out = canonicalize("---\npageSize: A4\nbodyFont: Inter\n---\n\nHi.\n");
    const idxBody = out.indexOf("bodyFont");
    const idxPage = out.indexOf("pageSize");
    assert.ok(idxBody < idxPage);
  });

  test("idempotent", () => {
    const src = "Hello world. This is sentence two.\nThis is on a new line.\n\nA second paragraph.\n";
    const once = canonicalize(src);
    const twice = canonicalize(once);
    assert.strictEqual(once, twice);
  });
});
