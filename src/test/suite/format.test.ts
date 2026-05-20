import * as assert from "assert";
import { parseSource } from "../../format/parse";
import { preprocessStyleSpans, parseAttrs, attrsToSource } from "../../format/style-spans";
import { mergeSettings } from "../../theme";

suite("BiteWord format", () => {
  test("parses a simple markdown document", () => {
    const result = parseSource("# Hello\n\nWorld.\n");
    assert.match(result.html, /<h1[^>]*>Hello<\/h1>/);
    assert.match(result.html, /<p>World\.<\/p>/);
  });

  test("preprocesses bracketed style spans", () => {
    const html = preprocessStyleSpans("Hello [world]{bold color=#900}!");
    assert.match(html, /<span data-bw-style="[^"]+" style="[^"]*font-weight:bold[^"]*">world<\/span>/);
  });

  test("parses attributes including booleans and quoted values", () => {
    const a = parseAttrs(`bold italic font="Times New Roman" size=18 color=#900`);
    assert.strictEqual(a.bold, true);
    assert.strictEqual(a.italic, true);
    assert.strictEqual(a.font, "Times New Roman");
    assert.strictEqual(a.size, 18);
    assert.strictEqual(a.color, "#900");
  });

  test("canonical attribute serialization is alphabetical", () => {
    const a = parseAttrs(`size=18 color=#900 italic bold font=Georgia`);
    const s = attrsToSource(a);
    assert.strictEqual(s, `bold italic color=#900 font=Georgia size=18`);
  });

  test("reads front matter settings", () => {
    const src = `---\npageSize: Letter\nmarginTB: 1in\n---\n\nHi.`;
    const result = parseSource(src);
    assert.strictEqual(result.settings.pageSize, "Letter");
    assert.strictEqual(result.settings.marginTB, 96);
  });

  test("falls back to defaults when front matter is malformed", () => {
    const src = `---\n: : bad yaml\n---\n\nHi.`;
    const result = parseSource(src);
    assert.ok(result.settings.pageSize);
  });

  test("mergeSettings handles missing values", () => {
    const s = mergeSettings({});
    assert.strictEqual(s.pageSize, "A4");
    assert.ok(s.bodyFontSize > 0);
  });
});
