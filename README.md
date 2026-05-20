# BiteWord

A VS Code extension that turns plain-text `.bw` files into Word-like paginated rich-text documents — without giving up version control.

> **Why?** Word documents are binaries: you can't diff them, you can't branch them, you can't review prose changes the way you review code. BiteWord stores documents as human-readable Markdown with a couple of small extensions, while editing them in a familiar Word-style paginated UI.

## Features

- **Word-like editing surface.** Real paginated pages with configurable size and margins. Type, format, paginate — all live.
- **Source you can read.** Documents are GitHub-flavored Markdown plus a Pandoc-style bracketed-span syntax for things Markdown can't express (font, size, color, alignment).
- **Real-time round-trip.** Every keystroke is serialized back to the source file. Every external edit (e.g. from `git pull`) flows back into the preview without losing your caret.
- **Toolbar styling.** Font, size, color, bold/italic/underline/strike, alignment.
- **Pagination.** Real page heights with text-flow splitting and list-aware breaks.
- **PDF export.** Browser-native via `window.print()`. No headless browser dependency.
- **HTML export.** Standalone, styled, single-file.
- **Reviewer-friendly diffs.** A canonicalizer flattens prose to one-sentence-per-line and sorts attributes — wire it up once with `BiteWord: Install Git Attributes` and `git diff` shows sentence-level changes instead of paragraph-level reflows.

## Quick start

1. Install the extension (sideload the `.vsix`).
2. Run **`BiteWord: New Document`** from the command palette and pick a location.
3. Type. Use the toolbar. Watch the source `.bw` file update in real time.
4. Run **`BiteWord: Export to PDF`** or **`BiteWord: Export to HTML`** when ready to share.
5. (Optional) Run **`BiteWord: Install Git Attributes`** in any repository containing `.bw` files for prose-friendly diffs.

## File format (`.bw`)

```markdown
---
pageSize: A4
marginTB: 72
marginLR: 72
bodyFont: Georgia
bodyFontSize: 12
headerFont: Georgia
headerFontSize: 14
lineHeightFactor: 1.5
---

# Chapter 1

Plain prose flows as Markdown. **Bold**, *italic*, `code` work as you'd expect.

Rich styling that Markdown can't express uses bracketed spans:

This sentence has [a red, large word]{color=#c00 size=18 bold} in it.

Block alignment is expressed as an `align` attribute on a span wrapping the whole block:

[This paragraph is centered.]{align=center}
```

### Supported front matter keys

| Key | Type | Default | Notes |
| --- | --- | --- | --- |
| `pageSize` | `A4 \| A5 \| Letter \| Legal` | `A4` | |
| `marginTB`, `marginLR` | number or string | `72` | px by default; accepts `1in`, `2.54cm`, `25mm`, `72pt` |
| `bodyFont`, `headerFont` | string | `Georgia` | any installed font |
| `bodyFontSize`, `headerFontSize` | number | `12`, `14` | pt |
| `lineHeightFactor` | number | `1.5` | multiplied by `bodyFontSize` |
| `paragraphIndent` | number | `0` | em |

### Bracketed-span attributes

| Attribute | Values |
| --- | --- |
| `font` | font family name |
| `size` | pt number |
| `color`, `bgcolor` | any CSS color |
| `bold`, `italic`, `underline`, `strike` | boolean (no value) |
| `align` | `left`, `center`, `right`, `justify` |
| `class` | CSS class name |

## Diff workflow

```sh
# One-time setup, per repository:
# (Via the command palette: BiteWord: Install Git Attributes)
# Adds *.bw diff=biteword to .gitattributes and configures git locally.

git diff README.bw
# Shows sentence-level changes, regardless of how lines wrap in your source.
```

The canonicalizer is also installed as a CLI: `npx biteword-canonicalize path/to/file.bw`.

## Architecture

- **Editor:** `CustomTextEditorProvider` renders a webview containing the paginated document. The webview is the source of truth for the in-progress edits; it serializes to `.bw` source on every change (debounced).
- **Parser:** `marked` for markdown, `gray-matter` for YAML front matter, plus a bracketed-span preprocessor.
- **Pagination:** in-webview measurement using `Range.getClientRects`, with text-aware splitting that backs up to word boundaries.
- **Canonicalizer:** a pure Node CLI (`out/canonicalize-cli.js`) used as a git `textconv` driver.

## Limitations (MVP)

- Bracketed spans cannot nest or contain `[` / `]` in their text.
- Tables, footnotes and complex Pandoc divs are not yet supported.
- `.docx` export is not implemented (use HTML export and open in Word).
- The pagination algorithm splits paragraphs and lists but not nested lists or table rows.

## Development

```sh
npm install
npm run build       # one-shot esbuild
npm run watch       # rebuild on change
npm test            # unit tests via @vscode/test-electron
```

Press `F5` in VS Code to launch an Extension Development Host with BiteWord loaded.

## License

See `LICENSE` (MIT).
