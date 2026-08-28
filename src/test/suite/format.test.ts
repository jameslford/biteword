import * as assert from "assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { parseSource, preserveBlankLines } from "../../format/parse";
import { loadProject, parseManifest } from "../../project";
import { renderSources } from "../../render";
import { parseTheme, themeToCss } from "../../theme-config";

suite("BiteWord format", () => {
  test("registers and resolves the optional BiteWord viewer", async () => {
    const extension = vscode.extensions.getExtension("biteword.biteword");
    assert.ok(extension, "BiteWord extension is not installed in the test host");
    await extension.activate();
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes("biteword.previewCurrent"));
    assert.ok(commands.includes("biteword.openTextEditor"));
    assert.ok(commands.includes("biteword.openMarkdownPreview"));

    const root = await fs.mkdtemp(path.join(os.tmpdir(), "biteword-viewer-test-"));
    const sourceUri = vscode.Uri.file(path.join(root, "sample.bw"));
    try {
      await fs.writeFile(sourceUri.fsPath, "# Viewer test\n");
      await vscode.commands.executeCommand("vscode.openWith", sourceUri, "biteword.preview");
      assert.ok(vscode.window.tabGroups.activeTabGroup.activeTab);
      await vscode.commands.executeCommand("biteword.openTextEditor");
      assert.strictEqual(vscode.window.activeTextEditor?.document.uri.fsPath, sourceUri.fsPath);
      assert.strictEqual(vscode.window.activeTextEditor?.document.languageId, "markdown");
      await vscode.commands.executeCommand("biteword.previewCurrent");
      await vscode.commands.executeCommand("biteword.openMarkdownPreview");
      await vscode.commands.executeCommand("workbench.action.closeActiveEditor");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  test("parses a simple markdown document", () => {
    const result = parseSource("# Hello\n\nWorld.\n");
    assert.match(result.html, /<h1[^>]*>Hello<\/h1>/);
    assert.match(result.html, /<p>World\.<\/p>/);
  });

  test("preserves each top-level blank line as a spacer", () => {
    const result = parseSource("One.\n\n\nTwo.\n");
    assert.strictEqual((result.html.match(/class="bw-spacer"/g) || []).length, 2);
  });

  test("does not add spacers inside fenced code", () => {
    const prepared = preserveBlankLines("```text\none\n\ntwo\n```\n");
    assert.strictEqual((prepared.match(/class="bw-spacer"/g) || []).length, 0);
  });

  test("treats bracketed style syntax as ordinary Markdown text", () => {
    const html = parseSource("Hello [world]{color=#900}!").html;
    assert.ok(!html.includes("data-bw-style"));
    assert.match(html, /\{color=#900\}/);
  });

  test("strips YAML front matter from rendered Markdown", () => {
    const src = `---\npageSize: Letter\nmarginTB: 1in\n---\n\nHi.`;
    const result = parseSource(src);
    assert.ok(!result.html.includes("pageSize"));
    assert.match(result.html, /Hi\./);
  });

  test("falls back to defaults when front matter is malformed", () => {
    const src = `---\n: : bad yaml\n---\n\nHi.`;
    const result = parseSource(src);
    assert.match(result.html, /bad yaml/);
  });

  test("resolves source-relative image URLs", () => {
    const result = parseSource("![Cover](images/cover.png)", { resolveImage: href => `resolved/${href}` });
    assert.match(result.html, /src="resolved\/images\/cover\.png"/);
  });

  test("parses semantic theme styles and page margins", () => {
    const theme = parseTheme(`page:\n  size: Letter\n  margins:\n    top: 1in\nstyles:\n  h1:\n    fontSize: 30pt\n`);
    assert.strictEqual(theme.page.size, "Letter");
    assert.strictEqual(theme.page.margins.top, 96);
    assert.match(themeToCss(theme), /\.bw-content h1\{[^}]*font-size:30pt/);
  });

  test("rejects arbitrary theme selectors", () => {
    assert.throws(() => parseTheme("styles:\n  script:\n    color: red\n"), /Unsupported theme selector/);
  });

  test("parses a versioned book manifest", () => {
    const manifest = parseManifest("version: 1\ntitle: A Book\nsources:\n  - manuscript\n");
    assert.strictEqual(manifest.title, "A Book");
    assert.deepStrictEqual(manifest.sources, ["manuscript"]);
  });

  test("expands project directories in numeric-aware lexical order", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "biteword-test-"));
    try {
      await fs.mkdir(path.join(root, "manuscript"));
      await fs.writeFile(path.join(root, "biteword.yml"), "version: 1\nsources:\n  - manuscript\n");
      await fs.writeFile(path.join(root, "manuscript", "10-last.md"), "last");
      await fs.writeFile(path.join(root, "manuscript", "2-middle.bw"), "middle");
      await fs.writeFile(path.join(root, "manuscript", "01-first.bw"), "first");
      const project = await loadProject(vscode.Uri.file(path.join(root, "biteword.yml")));
      assert.deepStrictEqual(project.sourceUris.map(uri => path.basename(uri.fsPath)), [
        "01-first.bw", "2-middle.bw", "10-last.md",
      ]);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  test("inserts a page boundary between every rendered source", () => {
    const theme = parseTheme("");
    const rendered = renderSources([
      { uri: vscode.Uri.file("/tmp/one.bw"), text: "One." },
      { uri: vscode.Uri.file("/tmp/two.md"), text: "Two." },
      { uri: vscode.Uri.file("/tmp/three.bw"), text: "Three." },
    ], theme);
    assert.strictEqual((rendered.html.match(/class="bw-page-break"/g) || []).length, 2);
  });
});
