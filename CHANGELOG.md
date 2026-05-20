# Change Log

All notable changes to the "extension-biteword" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [0.1.0] - Initial release

- Custom editor for `.bw` files (Markdown + bracketed style spans + YAML front matter).
- Word-like paginated editing surface with configurable page size and margins.
- Live round-trip: every keystroke is serialized back to source.
- Inline-styling toolbar: font, size, color/highlight, bold/italic/underline/strike, alignment.
- Document settings panel.
- HTML export and print-based PDF export.
- Canonicalizer CLI (`biteword-canonicalize`) plus `BiteWord: Install Git Attributes` command for sentence-level git diffs.
- New-document scaffolding command.