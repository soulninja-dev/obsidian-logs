# LogStream Plugin - Architecture

## Overview

LogStream is an Obsidian plugin enabling structured, reverse-chronological logging within notes. It renders custom UI wherever `logs` code blocks appear, featuring quick-add inputs, timestamps, and search/sort capabilities.

**Core Architecture:**
- Dual rendering: Markdown post-processors (Reading View) + CodeMirror 6 extensions (Live Preview)
- Simple file-based caching with mtime staleness detection
- Atomic file operations using `Vault.process()` for data integrity
- No indexing - renders ```logs blocks on-demand

---

## System Components

### Plugin Main (`main.ts`)
**Purpose:** Minimal lifecycle orchestration only
- Plugin load/unload
- Register views, processors, extensions
- Initialize LogService
- Register commands
- Settings management

### LogService (`data/LogService.ts`)
**Purpose:** Simple stateless service for reading/writing logs
- No indexing or file watching
- Provides read/write API for log entries
- Caches parsed entries per-file
- Pure data access layer

**Key Methods:**
- `getLogsForFile(file)`: Read and parse logs from a file (with caching)
- `addLogEntry(file, entry)`: Append a log entry to a file
- `clear()`: Clear all caches on plugin unload

**Cache Management:**
- Uses `CacheManager` instance for caching parsed log entries
- CacheManager uses file mtime for automatic staleness detection
- Cache invalidated after writes, re-parsed on next read
- Granular per-file caching avoids redundant parsing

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

**CacheManager (`data/CacheManager.ts`)**
- Simple Map-based cache with mtime staleness detection
- get/set/invalidate/clear operations
- Automatically detects file changes via mtime comparison

---

## Component Interaction

```
User Action (add log entry)
    ↓
InlineLogWidget
    ↓
LogService.addLogEntry()
    ↓
LogParser.serializeLogEntry()
    ↓
Vault.process() - atomic file modification
    ↓
CacheManager.invalidate() - invalidate cache for modified file
    ↓
UI refreshes on next render
```

```
Plugin Load
    ↓
LogService instantiated
    ↓
Register processors and extensions
    ↓
Ready (no indexing, logs parsed on-demand when rendered)
```

```
User Opens Note with ```logs
    ↓
ReadingViewProcessor or LivePreviewExtension detects ```logs block
    ↓
LogService.getLogsForFile() - checks cache or parses file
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

**Rendering:**
Logs are rendered wherever ```logs code blocks appear in markdown files. No frontmatter tagging or file indexing required.

**Settings:**
1. `dateFormat`: string, default: `'PPpp'`
2. `defaultSortOrder`: `'asc' | 'desc'`, default: `'desc'`
3. `quickAddPlaceholder`: string, default: `'Add log entry...'`
4. `maxEntriesPerFile`: number, default: `1000`

---

## File Structure

```
main.ts                          # Plugin entry, lifecycle only
data/
│   ├── LogService.ts            # Simple read/write service
│   ├── LogParser.ts             # Parse/serialize logs
│   └── CacheManager.ts          # Cache management
processors/
│   ├── ReadingViewProcessor.ts  # Reading view rendering
│   └── LivePreviewExtension.ts  # Live preview rendering
ui/
│   └── InlineLogWidget.ts       # Log stream UI component
commands/
│   └── AddLogEntryCommand.ts    # Add log entry command
models/
│   ├── LogEntry.ts              # LogEntry interface
│   ├── LogFilter.ts             # LogFilter interface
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

### 4. mtime-Based Cache Staleness
CacheManager uses file modification time (mtime) to automatically detect stale cache entries. No event listeners needed - cache freshness is validated on every read.

### 5. Component Lifecycle
Using `MarkdownRenderChild` provides automatic cleanup of event listeners and proper resource management, preventing memory leaks.

---

## Performance Strategy

**On-Demand Parsing:**
- No startup indexing or vault scanning
- Parse log entries only when ```logs blocks are rendered
- Cache parsed results per-file with mtime staleness detection

**Viewport Rendering:**
- Live Preview only renders widgets in visible viewport
- Decorations rebuild on viewport changes

**Minimal Overhead:**
- Stateless service with no event listeners
- Per-file cache invalidation after writes
- Cache automatically detects stale entries via mtime
