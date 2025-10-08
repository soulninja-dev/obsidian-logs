# LogStream Plugin - Implementation Checklist

## Phase 1: Project Setup

- [x] Initialize Obsidian plugin project structure
- [x] Set up TypeScript configuration (tsconfig.json)
- [x] Configure build system (esbuild/rollup)
- [x] Create manifest.json with plugin metadata
- [x] Set up hot reload for development
- [x] Create basic plugin main.ts file
- [x] Test plugin loads in Obsidian

## Phase 2: Data Models & Types

- [x] Create `models/LogEntry.ts` with interface
- [x] Create `models/LogFilter.ts` with interface
- [x] Create `models/Settings.ts` with interface and defaults
- [x] Create `models/LogstreamMetadata.ts` with interface
- [x] Export all types from models/index.ts

## Phase 3: Core Parser

- [x] Create `data/LogParser.ts` file
- [x] Implement `parseLogsSection()` method
- [x] Implement `parseLogEntries()` method
- [x] Implement `parseEntry()` method
- [x] Implement `serializeLogEntry()` method
- [x] Implement `createLogsSection()` method
- [x] Implement `insertLogEntry()` method
- [x] Test parser with various log formats
- [x] Test edge cases (empty logs, malformed YAML)

## Phase 4: Cache Manager

- [x] Create `data/CacheManager.ts` file
- [x] Implement cache storage (Map structures)
- [x] Implement `get()` method
- [x] Implement `set()` method
- [x] Implement `invalidate()` method
- [x] Implement `clear()` method
- [x] Add staleness checking logic

## Phase 5: LogStream Manager

- [x] Create `managers/LogStreamManager.ts` file
- [x] Set up Component class extension
- [x] Add logstreamIndex Map
- [x] Add logsCache Map
- [x] Implement `initialize()` method
- [x] Implement `buildIndex()` method
- [x] Implement `indexFile()` method
- [x] Implement `isLogstreamFile()` method (check frontmatter)
- [x] Implement `getLogsForFile()` method
- [x] Implement `getAllLogs()` method
- [x] Implement `addLogEntry()` using Vault.process()
- [x] Implement `handleFileChanged()` event handler
- [x] Implement `handleFileDeleted()` event handler
- [x] Implement `handleFileRenamed()` event handler
- [x] Wire up event listeners (modify, delete, rename)
- [x] Test index building on sample vault
- [x] Test CRUD operations

## Phase 6: Settings

- [x] Create `settings/SettingsTab.ts` file
- [x] Implement settings UI
- [x] Add date format setting
- [x] Add default sort order setting
- [x] Add quick-add placeholder setting
- [x] Add dashboard position setting
- [x] Add max entries per file setting
- [x] Implement `loadSettings()` in main.ts
- [x] Implement `saveSettings()` in main.ts

## Phase 7: Inline Widget (Reading View)

- [x] Create `ui/InlineLogWidget.ts` file
- [x] Extend MarkdownRenderChild
- [x] Implement constructor
- [x] Implement `onload()` method
- [x] Implement `loadLogs()` method
- [x] Implement `applyFilters()` method
- [x] Implement `render()` method
- [x] Implement `renderQuickAdd()` method
- [x] Implement `renderControls()` method (search + sort)
- [x] Implement `renderEntries()` method
- [x] Implement `formatTimestamp()` method
- [x] Implement `refresh()` method
- [x] Wire up DOM event listeners (registerDomEvent)
- [x] Wire up vault event listeners (registerEvent)

## Phase 8: Reading View Processor

- [x] Create `processors/ReadingViewProcessor.ts` file
- [x] Implement `register()` method
- [x] Register markdown code block processor for ```logs
- [x] Register markdown post processor for `<logs>` tags
- [x] Implement `processLogsBlock()` callback
- [x] Create and mount InlineLogWidget
- [x] Test both syntaxes (code blocks and HTML tags)
- [x] Wire up in main.ts
- [x] Test in various notes

## Phase 9: CSS Styling

- [x] Create `styles.css` file
- [x] Style `.logstream-container`
- [x] Style `.logstream-header`
- [x] Style `.logstream-quick-add` and `.logstream-quick-input`
- [x] Style `.logstream-quick-btn`
- [x] Style `.logstream-controls`
- [x] Style `.logstream-search`
- [x] Style `.logstream-sort-btn`
- [x] Style `.logstream-entries`
- [x] Style `.logstream-entry`
- [x] Style `.logstream-timestamp`
- [x] Style `.logstream-message`
- [x] Style `.logstream-separator`
- [x] Style `.logstream-empty`
- [x] Test in light theme
- [x] Test in dark theme
- [x] Ensure responsive design

## Phase 10: Live Preview Extension

- [x] Create `processors/LivePreviewExtension.ts` file
- [x] Import CodeMirror 6 dependencies
- [x] Create LogStreamWidget extends WidgetType
- [x] Implement `toDOM()` method for widget
- [x] Create ViewPlugin class
- [x] Implement `buildDecorations()` method
- [x] Use syntaxTree() to find logs blocks
- [x] Add widget decorations
- [x] Implement viewport-based rendering
- [x] Implement `update()` method
- [x] Create extension array
- [x] Register extension in main.ts
- [x] Test in Live Preview mode
- [x] Test viewport scrolling performance
- [x] Match styling with Reading View

## Phase 11: Dashboard View

- [x] Create `views/LogStreamDashboard.ts` file
- [x] Extend ItemView
- [x] Define VIEW_TYPE_LOGSTREAM constant
- [x] Implement `getViewType()` method
- [x] Implement `getDisplayText()` method
- [x] Implement `getIcon()` method
- [x] Implement `onOpen()` method
- [x] Implement `onClose()` method
- [x] Implement `loadLogs()` method
- [x] Implement `applyFilters()` method
- [x] Implement `render()` method
- [x] Implement `renderControls()` method
- [x] Implement `renderStats()` method
- [x] Implement `renderGroupedEntries()` method
- [x] Implement `renderLogEntry()` method
- [x] Implement `formatTimestamp()` method
- [x] Implement `refresh()` method
- [x] Add grouping logic (by file/date/none)
- [x] Wire up event listeners

## Phase 12: Dashboard Integration

- [x] Register view in main.ts
- [x] Implement `activateDashboard()` method
- [x] Add ribbon icon for dashboard
- [x] Add command palette command
- [x] Test opening dashboard
- [x] Test multiple dashboard instances
- [x] Test view persistence across sessions
- [x] Style dashboard with CSS
- [x] Test aggregation of logs from multiple files

## Phase 13: Commands

- [x] Add "Open Log Stream Dashboard" command
- [x] Add "Add log entry to current file" command
- [x] Test commands from command palette
- [x] Test commands with hotkeys
- [x] Add context menu integration (optional)

## Phase 14: Main Plugin Wiring

- [x] Initialize LogStreamManager in onload()
- [x] Initialize settings in onload()
- [x] Register ReadingViewProcessor
- [x] Register LivePreviewExtension
- [x] Register LogStreamDashboard view
- [x] Register all commands
- [x] Add ribbon icon
- [x] Use workspace.onLayoutReady() for initialization
- [x] Implement onunload() cleanup
- [x] Test plugin lifecycle

---

## BUG FIXES - Critical Issues

> See `bugfixes.md` for detailed analysis and specifications

### Phase BF1: Critical Bug Fixes (P0 - Make Features Work)

**Goal:** Dashboard and search functional with minimal changes

**Note:** Frontmatter requirement (`tag: logs`) is INTENTIONAL and should be kept.

#### File Discovery Debugging
- [x] Add console.log to `LogStreamManager.buildIndex()`
  - File: `managers/LogStreamManager.ts:131-165`
  - Log: Total files, files indexed, index contents
  - Goal: Understand if buildIndex is running and indexing files
- [x] Add console.log to `LogStreamManager.isLogstreamFile()`
  - File: `managers/LogStreamManager.ts:167-191`
  - Log: Each file checked, frontmatter values, boolean result
  - Goal: See if frontmatter check is working correctly
- [x] Add console.log to `LogStreamDashboard.loadLogs()`
  - File: `views/LogStreamDashboard.ts`
  - Log: Number of entries loaded, number of files
  - Goal: Verify dashboard is calling manager correctly
- [x] Run plugin and check console output
  - Open Obsidian dev tools (Cmd+Option+I)
  - Reload plugin
  - Check console for [LogStream] logs
  - Identify where the breakdown occurs
  - **FIXED:** Changed `tag` to `tags` and added array handling

#### Search Initialization Fix
- [ ] Initialize searchQuery in InlineLogWidget
  - File: `ui/InlineLogWidget.ts:43` OR `:71`
  - Change: `private searchQuery: string = '';`
  - Fixes undefined variable preventing search
- [ ] Initialize searchQuery in LogStreamDashboard
  - File: `views/LogStreamDashboard.ts:49`
  - Change: `private searchQuery: string = '';`
- [ ] Test search initializes correctly
  - Verify search filter works on first keystroke
  - Verify no undefined errors in console

### Phase BF2: Search UX Fix (P1 - Make Search Usable)

**Goal:** Search works without losing focus (~1 hour)

#### Partial Re-rendering Implementation
- [ ] Add `renderEntriesOnly()` method to InlineLogWidget
  - File: `ui/InlineLogWidget.ts`
  - Implement method that only re-renders `.logstream-entries` container
  - Preserves controls and search input
- [ ] Update search event handler in InlineLogWidget
  - File: `ui/InlineLogWidget.ts:227-231`
  - Change `this.render()` to `this.renderEntriesOnly()`
- [ ] Update sort event handler in InlineLogWidget
  - Change to use `renderEntriesOnly()` instead of full render
- [ ] Add `renderEntriesOnly()` method to LogStreamDashboard
  - File: `views/LogStreamDashboard.ts`
  - Similar implementation for dashboard entries
- [ ] Update search event handler in LogStreamDashboard
  - File: `views/LogStreamDashboard.ts:226-230`
  - Change to use `renderEntriesOnly()`
- [ ] Update sort/group event handlers in LogStreamDashboard
  - Change to use `renderEntriesOnly()`

#### Search UX Testing
- [ ] Test inline widget search maintains focus
  - Type multi-character search query
  - Verify input stays focused throughout
- [ ] Test dashboard search maintains focus
  - Type multi-character search query
  - Verify input stays focused
- [ ] Test search clearing works correctly
  - Clear search, verify all entries shown
- [ ] Test search with no results
  - Verify appropriate empty state message

### Phase BF3: Migrate to ````logs Code Blocks (P2 - Architecture)

**Goal:** Implement ````logs code blocks exclusively

**Decision:** Use ````logs code blocks only (confirmed)
- [ ] Rewrite `LogParser.parseLogsSection()`
  - File: `data/LogParser.ts`
  - Parse ````logs code block content instead of `<logs>` tags
  - Update regex from `/<logs>([\s\S]*?)<\/logs>/` to `/```logs\n([\s\S]*?)\n```/`
- [ ] Rewrite `LogParser.insertLogEntry()`
  - Modify code block content instead of `<logs>` sections
  - Ensure proper formatting inside code blocks
- [ ] Update ReadingViewProcessor
  - File: `processors/ReadingViewProcessor.ts`
  - Remove `registerMarkdownPostProcessor()` for `<logs>` tags
  - Keep only `registerMarkdownCodeBlockProcessor('logs')`
- [ ] Verify LivePreviewExtension works correctly
  - File: `processors/LivePreviewExtension.ts`
  - Already detects ````logs blocks
  - Should work once LogParser is updated
- [ ] Migrate user files from `<logs>` to ````logs
  - Manually or with script: convert `<logs></logs>` to ````logs blocks
  - Preserve all log entry content
  - Test with sample files first
  - Verify all log data preserved after migration
  - Verify widgets render correctly with new format
  - Verify adding entries works

### Phase BF4: Testing & Verification

**Goal:** Ensure all bugs are fixed and no regressions

#### Dashboard Testing
- [ ] Test dashboard with files having frontmatter
  - Files with `tag: logs` should still work
- [ ] Test dashboard with files without frontmatter
  - Files with just `<logs>` sections should appear
- [ ] Test dashboard with mixed files
  - Both types should appear correctly
- [ ] Test dashboard aggregation
  - Verify all log entries from all files display
- [ ] Test dashboard stats
  - Verify entry count and file count are accurate

#### Search Testing (Complete)
- [ ] Test inline search with various queries
  - Single word, multi-word, special characters
- [ ] Test dashboard search with various queries
  - Cross-file search functionality
- [ ] Test search performance with many entries
  - 100+ entries, verify responsive
- [ ] Test search empty states
  - No results message displays correctly
- [ ] Test search clearing
  - Verify all entries return

#### Syntax Testing (Post-Decision)
- [ ] Test chosen syntax in Reading View
  - Verify widget renders correctly
- [ ] Test chosen syntax in Live Preview
  - Verify widget renders correctly
  - Verify viewport performance
- [ ] Test adding entries
  - Verify entries write to correct format
- [ ] Test editing entries
  - Verify manual edits parse correctly
- [ ] Verify unused syntax is properly removed
  - No code processing removed syntax

#### Regression Testing
- [ ] Test settings persistence
  - Verify settings still save/load correctly
- [ ] Test event handling
  - File modify, delete, rename events
- [ ] Test cache invalidation
  - Verify cache updates on file changes
- [ ] Test quick-add functionality
  - Both inline and dashboard
- [ ] Test sort functionality
  - Ascending/descending order
- [ ] Test grouping in dashboard
  - By file, by date, none

### Phase BF5: Documentation & Polish

**Goal:** Production-ready with clear documentation

#### Documentation Updates
- [ ] Update `arch-impl-plan.md`
  - Remove contradictions about syntax
  - Document chosen syntax clearly
  - Update examples to match implementation
- [ ] Create/update README.md
  - Clear usage instructions
  - Examples with chosen syntax
  - Screenshots if applicable
- [ ] Document frontmatter requirements
  - Explain `tag: logs` is optional
  - Content-based discovery is automatic
- [ ] Add troubleshooting section
  - Common issues and solutions

#### Code Cleanup
- [ ] Remove dead code for unused syntax
  - Clean up unused imports
  - Remove commented-out code
- [ ] Add code comments for complex logic
  - Document why content-based discovery is needed
  - Explain partial re-rendering approach
- [ ] Run linter and fix issues
  - `eslint ./src/`
  - Address any warnings

#### Polish & UX Improvements
- [ ] Add loading states to dashboard
  - Show spinner while loading logs
  - "Loading..." message
- [ ] Improve error messages
  - Clear user-facing errors
  - Helpful suggestions
- [ ] Add auto-frontmatter suggestion
  - Detect files with `<logs>` but no frontmatter
  - Offer to add `tag: logs` for better performance
- [ ] Performance optimization
  - Test with large vault (1000+ notes)
  - Optimize if needed

---

## Notes

### Bug Fix Priority

**Phase BF1 (Critical)** - Without these, core features don't work:
- Dashboard empty (even with proper frontmatter)
- Search broken (uninitialized variable)

**Phase BF2 (High)** - Features work but UX is terrible:
- Search loses focus every keystroke

**Phase BF3 (Medium)** - Wrong syntax implementation:
- Need to migrate from `<logs>` tags to ````logs blocks
- Requires LogParser rewrite

**Phase BF4 & BF5** - Quality and polish:
- Thorough testing
- Documentation
- Production readiness