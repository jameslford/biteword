# BiteWord

BiteWord is a paginated Markdown preview and book-building extension for VS Code. Write in the normal text editor, keep every source file readable and diffable, and preview or export the result as physical pages.

It is intended for long-form writing that needs more structure than a single Markdown preview, without turning the source into a proprietary document format.

## Features

- **Normal Markdown editing.** `.bw` files use VS Code's Markdown language mode, including syntax highlighting, completion, outline, links, and extensions that work with Markdown.
- **Printed-page preview.** Render `.bw` or `.md` files as A4, A5, Letter, or Legal pages with configurable margins.
- **Meaningful whitespace.** Every top-level blank source line contributes one line of vertical space in preview. Additional blank lines create additional space.
- **Semantic styling.** Style all `#` headings, `##` headings, paragraphs, lists, blockquotes, and other Markdown elements through one YAML theme.
- **Book rollups.** Assemble ordered files and recursively expanded directories into one preview. Every source file begins on a new page.
- **Shared export pipeline.** Current-file and book previews can be printed to PDF or exported to HTML.
- **Source-control friendly.** Sources remain plain Markdown. The optional canonicalizer provides sentence-level Git diffs without rewriting working files.

## Quick Start

1. Open a `.bw` or `.md` file in VS Code.
2. Run **BiteWord: Open Preview**, use the editor-title preview button, or choose **Open With → BiteWord Preview**.
3. Keep editing in the text editor. The preview updates as the source changes.
4. Run **BiteWord: Open Theme** to create or edit global page and element styles.
5. Use **BiteWord: Print / Export PDF** or **BiteWord: Export HTML** for the current preview.

Use **BiteWord: New Book** to scaffold a manifest, theme, and first chapter.

### Document Views

The BiteWord sidebar and Command Palette expose three views of a `.bw` source:

- **BiteWord: Open in Text Editor** for editing with VS Code's Markdown language features
- **BiteWord: Open Preview** for paginated publishing output
- **BiteWord: Open Markdown Preview** for VS Code's standard Markdown rendering

The Explorer marks `.bw` sources with a `BW` decoration. The active VS Code file-icon theme controls the underlying icon and may choose its Markdown icon instead of BiteWord's contributed SVG.

The `markdownlint` extension also recognizes `.bw` as Markdown. Because BiteWord treats consecutive blank lines as meaningful, new books include a `.markdownlint-cli2.jsonc` override that disables only `MD012` for `.bw` files; all other lint rules remain enabled.

## Source Format

A `.bw` file is Markdown. BiteWord does not add inline styling syntax.

```markdown
# Chapter 1

Ordinary prose uses **bold**, *italic*, `code`, and other Markdown syntax.


This paragraph has two blank source lines before it, so the preview leaves two lines of vertical space.
```

The preview removes optional YAML front matter from rendered output for compatibility with existing Markdown files, but BiteWord layout and element styling live in the external theme.

### Whitespace

Top-level empty lines outside fenced code blocks are rendered as explicit spacer blocks. One empty source line equals one body line-height of space. Empty lines inside fenced code remain code content.

Single line breaks inside a paragraph retain normal Markdown semantics. Use an empty line when vertical spacing is intentional.

## Themes

`biteword-theme.yml` controls page geometry and semantic element classes:

```yaml
page:
  size: Letter
  margins:
    top: 1in
    right: 0.9in
    bottom: 1in
    left: 0.9in

styles:
  body:
    fontFamily: Georgia
    fontSize: 12pt
    lineHeight: 1.5
  h1:
    fontFamily: Georgia
    fontSize: 26pt
    marginBottom: 18pt
  h2:
    fontSize: 18pt
  p:
    marginTop: 0
    marginBottom: 0.6em
  blockquote:
    borderLeft: 3px solid #cccccc
    paddingLeft: 1em
```

Supported selectors are `body`, `p`, `h1` through `h6`, `blockquote`, `ul`, `ol`, `li`, `pre`, `code`, `a`, `hr`, and `img`.

Supported style properties are `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `lineHeight`, `color`, `backgroundColor`, `textAlign`, `textIndent`, the four `margin*` and `padding*` properties, `borderLeft`, `breakBefore`, and `breakAfter`.

Lengths accept CSS values such as `12pt`, `1em`, `24px`, or `1in`. Numeric page margins are interpreted as CSS pixels.

## Book Projects

A book is defined by `biteword.yml`:

```yaml
version: 1
title: My Book
theme: biteword-theme.yml
sources:
  - manuscript/00-front-matter
  - manuscript/01-part-one
  - manuscript/02-part-two
```

Each source can name a `.bw` file, a `.md` file, or a directory. Directories are expanded recursively in lexical, numeric-aware path order. Numeric filename prefixes provide an explicit and version-control-friendly chapter order:

```text
my-book/
├── biteword.yml
├── biteword-theme.yml
└── manuscript/
    ├── 00-front-matter/
    │   └── 01-title.bw
    ├── 01-part-one/
    │   ├── 01-opening.bw
    │   └── 02-second-chapter.bw
    └── 02-part-two/
        └── 01-next-chapter.md
```

Run **BiteWord: Preview Book** from any source beneath the project. Each source starts on a fresh page and may continue across as many pages as needed. Relative image paths are resolved from the source file containing the image.

## Diff Workflow

Run **BiteWord: Install Git Attributes** once per repository containing `.bw` files. It configures the included `biteword-canonicalize` text conversion driver:

```sh
git diff manuscript/01-chapter.bw
```

The canonicalizer formats prose as one sentence per line for diff output while preserving intentional blank-line runs.

## Architecture

- The VS Code text editor is the only writing surface and the source of truth.
- `marked` parses standard GitHub-flavored Markdown.
- The preview inserts explicit spacer blocks for source blank lines and paginates measured browser DOM nodes.
- YAML themes compile from an allowlisted schema to semantic CSS rules.
- Project manifests resolve source files deterministically before rendering them through the same pipeline used by single-file preview and export.

## Development

```sh
npm install
npm run build
npm run watch
npm test
```

Press `F5` in VS Code to launch an Extension Development Host with BiteWord loaded.

## Current Limitations

- Intentional whitespace applies to top-level empty lines; nested-list spacing follows Markdown parsing rules.
- Pagination splits paragraphs, blockquotes, and top-level lists, but not nested lists or table rows.
- PDF export uses VS Code's browser print dialog.
- HTML export references local images with file URLs rather than embedding them.
