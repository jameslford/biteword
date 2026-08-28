# Change Log

All notable changes to the "extension-biteword" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## Unreleased

- Add explicit Text Editor, BiteWord Preview, and Markdown Preview modes for `.bw` documents.
- Add a `BW` Explorer decoration while retaining Markdown language services.
- Configure new books so markdownlint allows intentional consecutive blank lines in `.bw` sources.
- Make the VS Code text editor the authoritative writing surface.
- Register `.bw` files as Markdown for standard language support.
- Replace the editable custom editor with a read-only paginated preview.
- Preserve top-level blank source lines as visible vertical space.
- Replace inline style spans with semantic styles in `biteword-theme.yml`.
- Add `biteword.yml` manifests and ordered multi-file/directory book previews.
- Start every rolled-up source file on a new page.
- Unify current-file and book HTML/PDF export around the preview render model.

## [0.1.0] - Initial release

- Custom editor for `.bw` files (Markdown + bracketed style spans + YAML front matter).
- Word-like paginated editing surface with configurable page size and margins.
- Live round-trip: every keystroke is serialized back to source.
- Inline-styling toolbar: font, size, color/highlight, bold/italic/underline/strike, alignment.
- Document settings panel.
- HTML export and print-based PDF export.
- Canonicalizer CLI (`biteword-canonicalize`) plus `BiteWord: Install Git Attributes` command for sentence-level git diffs.
- New-document scaffolding command.
