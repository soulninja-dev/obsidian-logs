# LogStream

## Overview

LogStream is an Obsidian plugin enabling structured, reverse-chronological logging within notes. It renders custom UI wherever `logs` code blocks appear, featuring quick-add inputs, timestamps, and search/sort capabilities.

**Core Architecture:**
- Dual rendering: Markdown post-processors (Reading View) + CodeMirror 6 extensions (Live Preview)
- Simple file-based caching with mtime staleness detection
- Atomic file operations using `Vault.process()` for data integrity
- renders ```logs blocks on-demand

## Demo

