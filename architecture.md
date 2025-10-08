# LogStream Plugin - Architecture

## Overview

LogStream is an Obsidian plugin enabling structured, reverse-chronological logging within notes. It renders custom UI wherever `logs` code blocks appear, featuring quick-add inputs, timestamps, and search/sort capabilities.

**Core Architecture:**
- Dual rendering: Markdown post-processors (Reading View) + CodeMirror 6 extensions (Live Preview)
- Event-driven caching for performance
- Atomic file operations using `Vault.process()` for data integrity
- Frontmatter tagging (`tags: logs`) for efficient indexing (supports both string and array format)

---

## System Components

### Plugin Main (`main.ts`)
**Purpose:** Minimal lifecycle orchestration only
- Plugin load/unload
- Register views, processors, extensions
- Initialize LogStreamManager
- Register commands
- Settings management

### LogStreamManager (`managers/LogStreamManager.ts`)
**Purpose:** Central business logic hub
- Maintains index of logstream files
- Caches parsed log entries
- Provides query interface (get, search, filter)
- Handles CRUD operations on logs
- Coordinates between UI and data layers
- Event-driven cache invalidation

**Indexing System:**
- `logstreamIndex`: Map<string, LogstreamMetadata> mapping file paths to metadata
- Only files with `tags` frontmatter property containing 'logs' are indexed
- `isLogstreamFile()` checks frontmatter `tags` property (plural):
  - Supports string format: `tags: logs`
  - Supports array format: `tags: [logs, other-tag]`
  - Uses `parseFrontMatterTags()` for normalization
- Metadata includes: file reference, lastUpdated timestamp, entryCount

**Cache Management:**
- Works alongside `CacheManager` instance for parsed log entries
- CacheManager uses file mtime for automatic staleness detection
- Cache invalidated on file changes, re-parsed on demand
- Granular per-file caching avoids full vault rescans

**Event Handling:**
- `vault.on('modify')`: Invalidates cache and re-indexes modified files
- `vault.on('delete')`: Removes file from index and cache
- `vault.on('rename')`: Handles path updates in index and cache
- `metadataCache.on('changed')`: Re-indexes when frontmatter changes
- All event listeners registered via `registerEvent()` for automatic cleanup

### Rendering Layer

**ReadingViewProcessor (`processors/ReadingViewProcessor.ts`)**
- Processes `logs` code blocks in Reading View
- Mounts InlineLogWidget components
- Uses `registerMarkdownCodeBlockProcessor()`

**LivePreviewExtension (`processors/LivePreviewExtension.ts`)**
- Renders log widgets in Live Preview mode
- Uses CodeMirror 6 ViewPlugin and decorations
- Viewport-based rendering for performance
- Only decorates visible ranges

### UI Components

**InlineLogWidget (`ui/InlineLogWidget.ts`)**
- Renders log stream UI within notes
- Quick-add input interface
- Display entries with timestamps
- Search and sort controls
- In-place editing support
- Extends `MarkdownRenderChild` for lifecycle management

### Data Layer

**LogParser (`data/LogParser.ts`)**
- Parses `logs` code blocks from file content
- Serializes log entries to markdown
- YAML metadata + markdown message format
- Handles insertion and updates

---

## Component Interaction

```
User Action (add log entry)
    ↓
InlineLogWidget
    ↓
LogStreamManager.addLogEntry()
    ↓
LogParser.serializeLogEntry()
    ↓
Vault.process() - atomic file modification
    ↓
Vault fires 'modify' event
    ↓
LogStreamManager invalidates cache
    ↓
InlineLogWidget.refresh() - re-renders UI
```

```
Plugin Load
    ↓
LogStreamManager.initialize()
    ↓
Build index (scan frontmatter for tags:logs - plural, string or array)
    ↓
Register event listeners
    ↓
Ready (logs parsed on-demand)
```

```
User Opens Note with ```logs
    ↓
ReadingViewProcessor (```logs code blocks) or LivePreviewExtension (CM6)
    ↓
Parse log entries from content
    ↓
Mount InlineLogWidget
    ↓
Render UI (quick-add, search, entries)
```

---

## Data Models

**LogEntry:**
- `timestamp`: ISO 8601 string
- `message`: string (markdown)
- `file`: TFile (added during aggregation)
- `metadata`: optional key-value pairs

**Storage Format:**
````
```logs
timestamp: 2025-10-08T14:23:45.000Z
---
Log message content here

timestamp: 2025-10-08T14:20:12.000Z
---
Another log entry
```
````

**File Identification:**
Files with `tags: logs` in frontmatter are indexed as logstream files. Supports both string format (`tags: logs`) and array format (`tags: [logs, other-tag]`).

**Settings:**
1. `dateFormat`: string, default: `'PPpp'`
2. `defaultSortOrder`: `'asc' | 'desc'`, default: `'desc'`
3. `quickAddPlaceholder`: string, default: `'Add log entry...'`
4. `maxEntriesPerFile`: number, default: `1000`

---

## File Structure

```
main.ts                          # Plugin entry, lifecycle only
managers/
│   └── LogStreamManager.ts      # Business logic, caching, events
processors/
│   ├── ReadingViewProcessor.ts  # Reading view rendering
│   └── LivePreviewExtension.ts  # Live preview rendering
ui/
│   └── InlineLogWidget.ts       # Log stream UI component
data/
│   ├── LogParser.ts             # Parse/serialize logs
│   └── CacheManager.ts          # Cache management
commands/
│   └── AddLogEntryCommand.ts    # Add log entry command
models/
│   ├── LogEntry.ts              # LogEntry interface
│   ├── LogFilter.ts             # LogFilter interface
│   ├── LogstreamMetadata.ts     # Metadata interface
│   └── Settings.ts              # Settings interface
settings/
│   └── SettingsTab.ts           # Settings UI
styles.css                       # Plugin styles
manifest.json                    # Plugin manifest
```

---

## Key Technical Decisions

### 1. Dual Rendering Strategy
Separate implementations for Reading View (post-processor) and Live Preview (CM6 extension) ensure optimal performance in each mode and consistent user experience.

### 2. Atomic File Operations
Always use `Vault.process()` for modifications to prevent race conditions and ensure data integrity with concurrent edits.

### 3. Markdown Storage Format
YAML metadata + markdown messages provides human-readable, editable logs compatible with Obsidian's renderer and supporting structured metadata.

### 4. Frontmatter Tagging
Using `tags: logs` leverages Obsidian's metadata cache for fast indexing without parsing file content. Supports both string and array formats.

### 5. Event-Driven Cache
Invalidate cache on file change events and rebuild on-demand ensures fresh data with optimal performance.

### 6. Component Lifecycle
Using `MarkdownRenderChild` provides automatic cleanup of event listeners and proper resource management, preventing memory leaks.

---

## Performance Strategy

**Lazy Loading:**
- Index builds only check frontmatter on startup
- Parse log entries on-demand when accessed
- Cache parsed results per-file

**Viewport Rendering:**
- Live Preview only renders widgets in visible viewport
- Decorations rebuild on viewport changes

**Granular Updates:**
- Per-file cache invalidation
- No full vault rescans on single file changes
- Debounced operations for rapid changes
