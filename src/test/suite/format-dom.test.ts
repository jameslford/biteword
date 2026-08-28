import * as assert from "assert";
import { canonicalize } from "../../format/canonicalize";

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

  test("preserves the number of blank lines", () => {
    const out = canonicalize("One.\n\n\nTwo.\n");
    assert.ok(out.includes("One.\n\n\nTwo."), JSON.stringify(out));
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
