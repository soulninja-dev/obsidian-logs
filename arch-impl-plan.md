# LogStream Plugin - Architecture & Implementation Plan

## Executive Summary

LogStream is an Obsidian plugin that enables structured, reverse-chronological logging within notes, providing a "feed-like" experience for personal changelog tracking. The plugin consists of two primary interfaces:

1. **Inline Log Widgets** - Custom UI rendered within notes wherever `<logs></logs>` tags appear, featuring quick-add inputs, timestamp display, and search/sort capabilities
2. **Unified Dashboard** - A dedicated sidebar view aggregating all logs across the vault with advanced filtering and management

**Core Technical Approach:**
- Dual rendering strategy: Markdown post-processors (Reading View) + CodeMirror 6 extensions (Live Preview)
- Event-driven caching architecture for performance
- Atomic file operations using `Vault.process()` to ensure data integrity
- Frontmatter-based indexing with `tag: logs` property for efficient cross-vault queries

**Key Architectural Principles:**
- Performance-first: Lazy loading, viewport-based rendering, debounced updates
- Data integrity: Atomic operations, consistent state management
- Native feel: Leverages Obsidian's design language and CSS variables
- Extensible: Component-based architecture for future enhancements

---

## System Architecture

### High-Level Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     LogStream Plugin                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   Plugin     │  │ LogStream    │  │   Settings   │     │
│  │   Main.ts    │─▶│   Manager    │  │   Manager    │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│         │                 │                                 │
│         │                 │                                 │
│         ▼                 ▼                                 │
│  ┌─────────────────────────────────┐                       │
│  │     Rendering Layer              │                       │
│  ├─────────────────────────────────┤                       │
│  │ ┌─────────────┐ ┌──────────────┐│                       │
│  │ │  Reading    │ │ Live Preview ││                       │
│  │ │  View       │ │  Extension   ││                       │
│  │ │  Processor  │ │  (CM6)       ││                       │
│  │ └─────────────┘ └──────────────┘│                       │
│  └─────────────────────────────────┘                       │
│         │                 │                                 │
│         └────────┬────────┘                                 │
│                  ▼                                          │
│  ┌─────────────────────────────────┐                       │
│  │     UI Components                │                       │
│  ├─────────────────────────────────┤                       │
│  │  - InlineLogWidget              │                       │
│  │  - QuickAddInput                │                       │
│  │  - LogEntryComponent            │                       │
│  │  - SearchBar                    │                       │
│  └─────────────────────────────────┘                       │
│                                                             │
│  ┌─────────────────────────────────┐                       │
│  │     Dashboard View               │                       │
│  ├─────────────────────────────────┤                       │
│  │  LogStreamDashboard (ItemView)  │                       │
│  │   - Aggregates all logs         │                       │
│  │   - Search/Filter/Sort          │                       │
│  │   - Quick-add interface         │                       │
│  └─────────────────────────────────┘                       │
│                                                             │
│  ┌─────────────────────────────────┐                       │
│  │     Data Layer                   │                       │
│  ├─────────────────────────────────┤                       │
│  │  - LogParser                    │                       │
│  │  - FileWatcher                  │                       │
│  │  - CacheManager                 │                       │
│  └─────────────────────────────────┘                       │
│                  │                                          │
│                  ▼                                          │
│  ┌─────────────────────────────────┐                       │
│  │   Obsidian Core APIs             │                       │
│  ├─────────────────────────────────┤                       │
│  │  - Vault API                    │                       │
│  │  - MetadataCache API            │                       │
│  │  - Workspace API                │                       │
│  │  - Editor API                   │                       │
│  └─────────────────────────────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

### Rendering Architecture Flow

```
User Opens Note with <logs></logs>
           │
           ▼
    ┌──────────────┐
    │ Reading View?│
    └──────┬───────┘
           │
     ┌─────┴─────┐
     │           │
   YES          NO
     │           │
     │           └──▶ Live Preview Mode
     │                      │
     ▼                      ▼
Markdown Post         CodeMirror 6
 Processor            View Plugin
     │                      │
     │                      │
     └──────┬───────────────┘
            │
            ▼
    Find <logs> sections
            │
            ▼
    Parse log entries
            │
            ▼
    Render InlineLogWidget
            │
            ▼
    ┌──────────────────┐
    │  Widget UI       │
    │  - Timestamps    │
    │  - Quick-add box │
    │  - Search/sort   │
    │  - Entry list    │
    └──────────────────┘
```

---

## Core Components

### 1. Plugin Main (`main.ts`)

**Responsibilities:**
- Plugin lifecycle management (load/unload)
- Register all views, processors, and extensions
- Initialize LogStreamManager
- Register commands and ribbon icons
- Settings management

**Key Methods:**
```typescript
export default class LogStreamPlugin extends Plugin {
  settings: LogStreamSettings;
  logManager: LogStreamManager;

  async onload(): Promise<void>
  async onunload(): Promise<void>
  async loadSettings(): Promise<void>
  async saveSettings(): Promise<void>

  private registerViews(): void
  private registerProcessors(): void
  private registerExtensions(): void
  private registerCommands(): void
}
```

**APIs Used:**
- `Plugin.registerView()` - Register dashboard view
- `Plugin.registerMarkdownCodeBlockProcessor()` - Register reading view processor
- `Plugin.registerEditorExtension()` - Register live preview extension
- `Plugin.addCommand()` - Register commands
- `Plugin.addRibbonIcon()` - Add dashboard toggle button
- `Plugin.loadData()` / `Plugin.saveData()` - Settings persistence

---

### 2. LogStreamManager (`managers/LogStreamManager.ts`)

**Responsibilities:**
- Central business logic hub
- Maintain index of all logstream files
- Cache parsed log entries
- Provide query interface
- Handle log CRUD operations
- Coordinate between UI and data layers

**Key Methods:**
```typescript
export class LogStreamManager extends Component {
  private logstreamIndex: Map<string, LogstreamMetadata>;
  private logsCache: Map<string, LogEntry[]>;
  private isIndexReady: boolean;

  // Lifecycle
  async initialize(): Promise<void>
  onunload(): void

  // Index management
  private async buildIndex(): Promise<void>
  private async indexFile(file: TFile): Promise<void>
  private isLogstreamFile(cache: CachedMetadata): boolean
  private invalidateFileCache(path: string): void

  // Query operations
  async getAllLogs(): Promise<LogEntry[]>
  async getLogsForFile(file: TFile): Promise<LogEntry[]>
  async searchLogs(query: string): Promise<LogEntry[]>
  async filterLogs(filter: LogFilter): Promise<LogEntry[]>

  // Mutation operations
  async addLogEntry(file: TFile, entry: LogEntry): Promise<void>
  async updateLogEntry(file: TFile, index: number, entry: LogEntry): Promise<void>
  async deleteLogEntry(file: TFile, index: number): Promise<void>

  // Event handlers
  private handleFileChanged(file: TFile, cache: CachedMetadata): void
  private handleFileDeleted(file: TFile): void
  private handleFileRenamed(file: TFile, oldPath: string): void
}
```

**APIs Used:**
- `Vault.getMarkdownFiles()` - Get all markdown files
- `MetadataCache.getFileCache()` - Get file metadata
- `MetadataCache.on('changed')` - Listen for metadata updates
- `MetadataCache.on('deleted')` - Listen for deletions
- `Vault.on('rename')` - Listen for file renames
- `Vault.process()` - Atomic file modifications
- `parseFrontMatterTags()` - Extract tags from frontmatter

**File Reference:** `obsidian-developer-docs/Reference/TypeScript API/MetadataCache.md`

---

### 3. Reading View Processor (`processors/ReadingViewProcessor.ts`)

**Responsibilities:**
- Process `<logs></logs>` sections in Reading View
- Create and mount InlineLogWidget components
- Handle component lifecycle

**Implementation:**
```typescript
export class ReadingViewProcessor {
  constructor(private plugin: LogStreamPlugin) {}

  register(): void {
    this.plugin.registerMarkdownCodeBlockProcessor(
      'logs',
      this.processLogsBlock.bind(this)
    );
  }

  private processLogsBlock(
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext
  ): void {
    const file = this.plugin.app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (!(file instanceof TFile)) return;

    const widget = new InlineLogWidget(
      el,
      file,
      this.plugin.logManager,
      this.plugin.settings
    );

    ctx.addChild(widget);
  }
}
```

**Alternative Syntax Support:**
Also register a general post-processor to support `<logs></logs>` HTML tags:

```typescript
this.plugin.registerMarkdownPostProcessor((element, context) => {
  const logsElements = element.findAll('logs');
  for (const logsEl of logsElements) {
    // Convert to widget
  }
});
```

**APIs Used:**
- `Plugin.registerMarkdownCodeBlockProcessor()` - For ```logs code blocks
- `Plugin.registerMarkdownPostProcessor()` - For `<logs>` HTML tags
- `MarkdownPostProcessorContext.addChild()` - Register component for lifecycle
- `MarkdownPostProcessorContext.sourcePath` - Get file path
- `MarkdownPostProcessorContext.frontmatter` - Access frontmatter

**File Reference:** `obsidian-developer-docs/Plugins/Editor/Markdown post processing.md`

---

### 4. Live Preview Extension (`processors/LivePreviewExtension.ts`)

**Responsibilities:**
- Render log widgets in Live Preview mode
- Use CodeMirror 6 decorations
- Viewport-based rendering for performance

**Implementation:**
```typescript
import { EditorView, ViewPlugin, ViewUpdate, Decoration, DecorationSet } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';

export class LivePreviewExtension {
  constructor(private plugin: LogStreamPlugin) {}

  create(): Extension[] {
    return [
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet;

          constructor(view: EditorView) {
            this.decorations = this.buildDecorations(view);
          }

          update(update: ViewUpdate) {
            if (update.docChanged || update.viewportChanged) {
              this.decorations = this.buildDecorations(update.view);
            }
          }

          buildDecorations(view: EditorView): DecorationSet {
            const builder = new RangeSetBuilder<Decoration>();

            for (let { from, to } of view.visibleRanges) {
              syntaxTree(view.state).iterate({
                from,
                to,
                enter: (node) => {
                  // Find code blocks with 'logs' language
                  if (node.name === 'HyperMD-codeblock-begin') {
                    // Parse and create widget decoration
                    const widget = Decoration.widget({
                      widget: new LogStreamWidget(
                        this.plugin.logManager,
                        // ... widget data
                      ),
                      side: 1
                    });
                    builder.add(node.from, node.from, widget);
                  }
                }
              });
            }

            return builder.finish();
          }
        },
        {
          decorations: (value) => value.decorations,
        }
      )
    ];
  }
}

class LogStreamWidget extends WidgetType {
  constructor(
    private manager: LogStreamManager,
    private data: any
  ) {
    super();
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement('div');
    container.className = 'logstream-widget-live-preview';

    // Render UI (similar to InlineLogWidget)

    return container;
  }
}
```

**APIs Used:**
- `Plugin.registerEditorExtension()` - Register extension
- `ViewPlugin.fromClass()` - Create view plugin
- `Decoration.widget()` - Create widget decoration
- `WidgetType.toDOM()` - Render widget
- `syntaxTree()` - Parse document structure

**File References:**
- `obsidian-developer-docs/Plugins/Editor/Editor extensions.md`
- `obsidian-developer-docs/Plugins/Editor/Decorations.md`
- `obsidian-developer-docs/Plugins/Editor/View plugins.md`

---

### 5. InlineLogWidget (`ui/InlineLogWidget.ts`)

**Responsibilities:**
- Render log stream UI within notes
- Provide quick-add input interface
- Display log entries with timestamps
- Handle search and sort
- Support in-place editing

**Implementation:**
```typescript
export class InlineLogWidget extends MarkdownRenderChild {
  private containerEl: HTMLElement;
  private file: TFile;
  private manager: LogStreamManager;
  private settings: LogStreamSettings;

  private logs: LogEntry[] = [];
  private filteredLogs: LogEntry[] = [];
  private searchQuery: string = '';
  private sortOrder: 'asc' | 'desc' = 'desc';

  constructor(
    containerEl: HTMLElement,
    file: TFile,
    manager: LogStreamManager,
    settings: LogStreamSettings
  ) {
    super(containerEl);
    this.containerEl = containerEl;
    this.file = file;
    this.manager = manager;
    this.settings = settings;
  }

  async onload(): Promise<void> {
    this.containerEl.empty();
    this.containerEl.addClass('logstream-container');

    await this.loadLogs();
    this.render();

    // Listen for log updates
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (file.path === this.file.path) {
          this.refresh();
        }
      })
    );
  }

  private async loadLogs(): Promise<void> {
    this.logs = await this.manager.getLogsForFile(this.file);
    this.applyFilters();
  }

  private applyFilters(): void {
    let filtered = [...this.logs];

    // Apply search
    if (this.searchQuery) {
      filtered = filtered.filter(log =>
        log.message.toLowerCase().includes(this.searchQuery.toLowerCase())
      );
    }

    // Apply sort
    filtered.sort((a, b) => {
      const aTime = new Date(a.timestamp).getTime();
      const bTime = new Date(b.timestamp).getTime();
      return this.sortOrder === 'desc' ? bTime - aTime : aTime - bTime;
    });

    this.filteredLogs = filtered;
  }

  private render(): void {
    this.containerEl.empty();

    // Header with controls
    const header = this.containerEl.createDiv('logstream-header');
    this.renderQuickAdd(header);
    this.renderControls(header);

    // Log entries
    const entriesContainer = this.containerEl.createDiv('logstream-entries');
    this.renderEntries(entriesContainer);
  }

  private renderQuickAdd(container: HTMLElement): void {
    const quickAddContainer = container.createDiv('logstream-quick-add');

    const input = quickAddContainer.createEl('input', {
      type: 'text',
      placeholder: 'Add log entry...',
      cls: 'logstream-quick-input'
    });

    const addBtn = quickAddContainer.createEl('button', {
      text: 'Add',
      cls: 'logstream-quick-btn'
    });

    this.registerDomEvent(addBtn, 'click', async () => {
      const message = input.value.trim();
      if (!message) return;

      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        message
      };

      await this.manager.addLogEntry(this.file, entry);
      input.value = '';
      await this.refresh();
    });

    this.registerDomEvent(input, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        addBtn.click();
      }
    });
  }

  private renderControls(container: HTMLElement): void {
    const controls = container.createDiv('logstream-controls');

    // Search
    const searchInput = controls.createEl('input', {
      type: 'text',
      placeholder: 'Search logs...',
      cls: 'logstream-search',
      value: this.searchQuery
    });

    this.registerDomEvent(searchInput, 'input', (e: Event) => {
      this.searchQuery = (e.target as HTMLInputElement).value;
      this.applyFilters();
      this.render();
    });

    // Sort toggle
    const sortBtn = controls.createEl('button', {
      text: this.sortOrder === 'desc' ? '↓ Newest' : '↑ Oldest',
      cls: 'logstream-sort-btn'
    });

    this.registerDomEvent(sortBtn, 'click', () => {
      this.sortOrder = this.sortOrder === 'desc' ? 'asc' : 'desc';
      this.applyFilters();
      this.render();
    });
  }

  private renderEntries(container: HTMLElement): void {
    if (this.filteredLogs.length === 0) {
      container.createEl('p', {
        text: 'No log entries yet',
        cls: 'logstream-empty'
      });
      return;
    }

    for (let i = 0; i < this.filteredLogs.length; i++) {
      const log = this.filteredLogs[i];
      const entryEl = container.createDiv('logstream-entry');

      // Timestamp
      const timestamp = entryEl.createEl('div', {
        text: this.formatTimestamp(log.timestamp),
        cls: 'logstream-timestamp'
      });

      // Message
      const message = entryEl.createEl('div', {
        text: log.message,
        cls: 'logstream-message'
      });

      // Separator (except for last entry)
      if (i < this.filteredLogs.length - 1) {
        container.createEl('hr', { cls: 'logstream-separator' });
      }
    }
  }

  private formatTimestamp(iso: string): string {
    const date = new Date(iso);
    // Use settings.dateFormat or default
    return date.toLocaleString();
  }

  private async refresh(): Promise<void> {
    await this.loadLogs();
    this.render();
  }

  onunload(): void {
    // Cleanup handled by registerEvent/registerDomEvent
  }
}
```

**APIs Used:**
- `MarkdownRenderChild` - Base class with lifecycle
- `Component.registerDomEvent()` - Auto-cleanup event listeners
- `Component.registerEvent()` - Auto-cleanup Obsidian events
- `HTMLElement.createEl()` - Create DOM elements
- `HTMLElement.addClass()` - Add CSS classes

**File Reference:** `obsidian-developer-docs/Reference/TypeScript API/MarkdownRenderChild.md`

---

### 6. LogStreamDashboard View (`views/LogStreamDashboard.ts`)

**Responsibilities:**
- Unified dashboard showing all logs from vault
- Advanced search and filtering
- Sort by multiple criteria
- Quick-add to any logstream file
- File grouping and navigation

**Implementation:**
```typescript
export const VIEW_TYPE_LOGSTREAM = 'logstream-dashboard';

export class LogStreamDashboard extends ItemView {
  private manager: LogStreamManager;
  private settings: LogStreamSettings;

  private allLogs: LogEntry[] = [];
  private filteredLogs: LogEntry[] = [];
  private searchQuery: string = '';
  private sortBy: 'timestamp' | 'file' = 'timestamp';
  private groupBy: 'none' | 'file' | 'date' = 'file';

  constructor(leaf: WorkspaceLeaf, manager: LogStreamManager, settings: LogStreamSettings) {
    super(leaf);
    this.manager = manager;
    this.settings = settings;
  }

  getViewType(): string {
    return VIEW_TYPE_LOGSTREAM;
  }

  getDisplayText(): string {
    return 'Log Stream';
  }

  getIcon(): string {
    return 'list-ordered';
  }

  async onOpen(): Promise<void> {
    await this.loadLogs();
    this.render();

    // Listen for vault changes
    this.registerEvent(
      this.app.vault.on('modify', () => {
        this.refresh();
      })
    );
  }

  async onClose(): Promise<void> {
    // Cleanup
  }

  private async loadLogs(): Promise<void> {
    this.allLogs = await this.manager.getAllLogs();
    this.applyFilters();
  }

  private applyFilters(): void {
    let filtered = [...this.allLogs];

    if (this.searchQuery) {
      filtered = filtered.filter(log =>
        log.message.toLowerCase().includes(this.searchQuery.toLowerCase())
      );
    }

    // Sort
    if (this.sortBy === 'timestamp') {
      filtered.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    }

    this.filteredLogs = filtered;
  }

  private render(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass('logstream-dashboard');

    // Header
    const header = container.createDiv('logstream-dashboard-header');
    header.createEl('h4', { text: 'Log Stream Dashboard' });

    // Controls
    this.renderControls(container);

    // Stats
    this.renderStats(container);

    // Entries
    this.renderGroupedEntries(container);
  }

  private renderControls(container: HTMLElement): void {
    const controls = container.createDiv('logstream-dashboard-controls');

    // Search
    const searchInput = controls.createEl('input', {
      type: 'text',
      placeholder: 'Search all logs...',
      cls: 'logstream-search'
    });

    this.registerDomEvent(searchInput, 'input', (e: Event) => {
      this.searchQuery = (e.target as HTMLInputElement).value;
      this.applyFilters();
      this.render();
    });

    // Group by
    const groupSelect = controls.createEl('select', { cls: 'logstream-group-select' });
    ['none', 'file', 'date'].forEach(option => {
      groupSelect.createEl('option', { text: option, value: option });
    });

    this.registerDomEvent(groupSelect, 'change', (e: Event) => {
      this.groupBy = (e.target as HTMLSelectElement).value as any;
      this.render();
    });
  }

  private renderStats(container: HTMLElement): void {
    const stats = container.createDiv('logstream-stats');
    stats.createEl('span', {
      text: `${this.filteredLogs.length} entries across ${this.manager.getLogstreamFileCount()} files`
    });
  }

  private renderGroupedEntries(container: HTMLElement): void {
    const entriesContainer = container.createDiv('logstream-dashboard-entries');

    if (this.groupBy === 'file') {
      // Group by file
      const byFile = new Map<string, LogEntry[]>();
      this.filteredLogs.forEach(log => {
        if (!byFile.has(log.file.path)) {
          byFile.set(log.file.path, []);
        }
        byFile.get(log.file.path)!.push(log);
      });

      byFile.forEach((logs, filePath) => {
        const group = entriesContainer.createDiv('logstream-group');

        // Group header
        const header = group.createEl('h5', {
          text: filePath,
          cls: 'logstream-group-header'
        });

        // Make clickable to open file
        this.registerDomEvent(header, 'click', async () => {
          const file = this.app.vault.getAbstractFileByPath(filePath);
          if (file instanceof TFile) {
            await this.app.workspace.getLeaf(false).openFile(file);
          }
        });

        // Render logs
        logs.forEach(log => this.renderLogEntry(group, log));
      });
    } else {
      // No grouping
      this.filteredLogs.forEach(log => this.renderLogEntry(entriesContainer, log));
    }
  }

  private renderLogEntry(container: HTMLElement, log: LogEntry): void {
    const entryEl = container.createDiv('logstream-entry');

    entryEl.createEl('div', {
      text: this.formatTimestamp(log.timestamp),
      cls: 'logstream-timestamp'
    });

    entryEl.createEl('div', {
      text: log.message,
      cls: 'logstream-message'
    });
  }

  private formatTimestamp(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  private async refresh(): Promise<void> {
    await this.loadLogs();
    this.render();
  }
}
```

**Registration in Plugin:**
```typescript
this.registerView(
  VIEW_TYPE_LOGSTREAM,
  (leaf) => new LogStreamDashboard(leaf, this.logManager, this.settings)
);

// Command to open dashboard
this.addCommand({
  id: 'open-logstream-dashboard',
  name: 'Open Log Stream Dashboard',
  callback: () => this.activateDashboard()
});

async activateDashboard() {
  const { workspace } = this.app;

  let leaf = workspace.getLeavesOfType(VIEW_TYPE_LOGSTREAM)[0];

  if (!leaf) {
    leaf = workspace.getRightLeaf(false);
    await leaf.setViewState({
      type: VIEW_TYPE_LOGSTREAM,
      active: true
    });
  }

  workspace.revealLeaf(leaf);
}
```

**APIs Used:**
- `ItemView` - Base class for custom views
- `Plugin.registerView()` - Register view type
- `Workspace.getLeavesOfType()` - Find existing instances
- `Workspace.getRightLeaf()` - Create in sidebar
- `WorkspaceLeaf.setViewState()` - Set view
- `Workspace.revealLeaf()` - Show view

**File Reference:** `obsidian-developer-docs/Plugins/User interface/Views.md`

---

### 7. LogParser (`data/LogParser.ts`)

**Responsibilities:**
- Parse `<logs></logs>` sections from file content
- Serialize log entries to markdown
- Handle multiple log entry formats
- Validate and sanitize input

**Implementation:**
```typescript
export class LogParser {
  static readonly LOGS_REGEX = /<logs>([\s\S]*?)<\/logs>/g;
  static readonly ENTRY_SEPARATOR = '\n---\n';

  /**
   * Parse logs section from file content
   */
  static parseLogsSection(content: string): { content: string; startOffset: number; endOffset: number } | null {
    const regex = /<logs>([\s\S]*?)<\/logs>/;
    const match = regex.exec(content);

    if (!match) return null;

    return {
      content: match[1].trim(),
      startOffset: match.index,
      endOffset: match.index + match[0].length
    };
  }

  /**
   * Parse log entries from logs section content
   */
  static parseLogEntries(logsContent: string): LogEntry[] {
    const entries: LogEntry[] = [];

    // Split by separator
    const parts = logsContent.split(this.ENTRY_SEPARATOR);

    for (let i = 0; i < parts.length; i += 2) {
      if (i + 1 >= parts.length) break;

      const metadataBlock = parts[i].trim();
      const messageBlock = parts[i + 1].trim();

      try {
        const entry = this.parseEntry(metadataBlock, messageBlock);
        if (entry) entries.push(entry);
      } catch (e) {
        console.error('Failed to parse log entry:', e);
      }
    }

    return entries;
  }

  /**
   * Parse single log entry
   */
  private static parseEntry(metadataBlock: string, messageBlock: string): LogEntry | null {
    if (!metadataBlock || !messageBlock) return null;

    // Parse YAML frontmatter
    const metadata = parseYaml(metadataBlock) as any;

    return {
      timestamp: metadata.timestamp || new Date().toISOString(),
      message: messageBlock,
      metadata: metadata
    };
  }

  /**
   * Serialize log entry to markdown
   */
  static serializeLogEntry(entry: LogEntry): string {
    const metadata = {
      timestamp: entry.timestamp
    };

    const yamlBlock = stringifyYaml(metadata).trim();
    return `${yamlBlock}\n${this.ENTRY_SEPARATOR}${entry.message}`;
  }

  /**
   * Create complete logs section with entries
   */
  static createLogsSection(entries: LogEntry[]): string {
    const serialized = entries.map(e => this.serializeLogEntry(e)).join('\n');
    return `<logs>\n${serialized}\n</logs>`;
  }

  /**
   * Insert log entry into existing logs section
   */
  static insertLogEntry(content: string, entry: LogEntry, position: 'start' | 'end' = 'end'): string {
    const section = this.parseLogsSection(content);
    const serialized = this.serializeLogEntry(entry);

    if (!section) {
      // Create new logs section
      return content + '\n\n<logs>\n' + serialized + '\n</logs>';
    }

    const before = content.substring(0, section.startOffset);
    const after = content.substring(section.endOffset);
    const logsContent = section.content;

    let newLogsContent: string;
    if (position === 'end') {
      newLogsContent = logsContent + '\n' + serialized;
    } else {
      newLogsContent = serialized + '\n' + logsContent;
    }

    return before + '<logs>\n' + newLogsContent + '\n</logs>' + after;
  }
}
```

**APIs Used:**
- `parseYaml()` - Parse YAML strings
- `stringifyYaml()` - Serialize to YAML
- Regular expressions for pattern matching

**File Reference:** `obsidian-developer-docs/Reference/TypeScript API/parseYaml.md`

---

## Data Models

### Core Interfaces

```typescript
/**
 * Represents a single log entry
 */
interface LogEntry {
  timestamp: string;        // ISO 8601 format
  message: string;
  file?: TFile;            // Added during aggregation
  metadata?: Record<string, any>;
}

/**
 * Metadata about a logstream file
 */
interface LogstreamMetadata {
  file: TFile;
  lastUpdated: number;     // mtime timestamp
  entryCount: number;
}

/**
 * Filter criteria for querying logs
 */
interface LogFilter {
  searchQuery?: string;
  dateFrom?: Date;
  dateTo?: Date;
  files?: TFile[];
}

/**
 * Plugin settings
 */
interface LogStreamSettings {
  dateFormat: string;
  defaultSortOrder: 'asc' | 'desc';
  quickAddPlaceholder: string;
  dashboardPosition: 'left' | 'right';
  maxEntriesPerFile: number;
}

const DEFAULT_SETTINGS: LogStreamSettings = {
  dateFormat: 'PPpp',       // date-fns format
  defaultSortOrder: 'desc',
  quickAddPlaceholder: 'Add log entry...',
  dashboardPosition: 'right',
  maxEntriesPerFile: 1000
};
```

### Log Entry Storage Format

**Markdown Format (Recommended):**

```markdown
<logs>
timestamp: 2025-10-08T14:23:45.000Z
---
Deployed version 2.1.0 to production environment. All services running smoothly.

timestamp: 2025-10-08T14:20:12.000Z
---
Database query timeout on user_sessions table. Investigating connection pool settings.

timestamp: 2025-10-08T13:15:30.000Z
---
API rate limit approaching 80% threshold for external service integration.
</logs>
```

**Rationale:**
- Human-readable and editable
- YAML metadata block for structured data
- Clear separation with `---` dividers
- Timestamp in ISO 8601 for parsing consistency
- Compatible with Obsidian's markdown renderer
- Easy to parse with regex
- Supports arbitrary metadata fields

---


## File Structure

```
logstream-plugin/
├── src/
│   ├── main.ts                         # Plugin entry point
│   │
│   ├── managers/
│   │   └── LogStreamManager.ts        # Core business logic
│   │
│   ├── processors/
│   │   ├── ReadingViewProcessor.ts    # Markdown post processor
│   │   └── LivePreviewExtension.ts    # CodeMirror 6 extension
│   │
│   ├── views/
│   │   └── LogStreamDashboard.ts      # Dashboard ItemView
│   │
│   ├── ui/
│   │   ├── InlineLogWidget.ts         # Inline log component
│   │   ├── QuickAddInput.ts           # Quick-add input component
│   │   ├── LogEntryComponent.ts       # Single log entry renderer
│   │   └── SearchBar.ts               # Search component
│   │
│   ├── data/
│   │   ├── LogParser.ts               # Parse/serialize logs
│   │   ├── CacheManager.ts            # Cache management
│   │   └── FileWatcher.ts             # File change detection
│   │
│   ├── models/
│   │   ├── LogEntry.ts                # Data models
│   │   ├── LogFilter.ts               # Filter types
│   │   └── Settings.ts                # Settings types
│   │
│   ├── utils/
│   │   ├── dateFormat.ts              # Date formatting utilities
│   │   └── logger.ts                  # Debug logging
│   │
│   └── settings/
│       └── SettingsTab.ts             # Settings UI
│
├── styles.css                         # Plugin styles
├── manifest.json                      # Plugin manifest
├── package.json                       # NPM dependencies
├── tsconfig.json                      # TypeScript config
├── esbuild.config.mjs                 # Build config
└── README.md                          # Documentation
```

---

## Key Technical Decisions

### 1. Dual Rendering Strategy

**Decision:** Implement both markdown post-processor and CodeMirror extension

**Rationale:**
- Reading View and Live Preview require different approaches
- Post-processor: Simple, reliable for Reading View
- CM6 extension: Required for Live Preview, more complex but powerful
- Users expect consistent behavior across modes
- Performance: Each optimized for its rendering context

**Trade-offs:**
- Increased code complexity (two rendering paths)
- More testing required
- Better user experience overall

---

### 2. Atomic File Operations with Vault.process()

**Decision:** Always use `Vault.process()` for file modifications

**Rationale:**
- Prevents race conditions with concurrent edits
- Ensures data integrity
- Handles file locks properly
- Synchronous callback guarantees consistency
- Obsidian best practice

**Alternative Considered:**
- `Vault.modify()` - Simpler but unsafe for concurrent access
- Direct file I/O - Not recommended, bypasses Obsidian's caching

---

### 3. Markdown-based Storage Format

**Decision:** Store logs as YAML metadata + markdown messages

**Rationale:**
- Human-readable and editable
- Works with Obsidian's markdown renderer
- Easy to parse with existing tools
- Supports structured metadata
- Future-proof for additional fields
- No binary dependencies

**Alternative Considered:**
- Pure JSON - Less readable, harder to edit manually
- Custom binary format - Not portable, complex
- Dataview-style inline fields - Less structured

---

### 4. Frontmatter Tagging for Indexing

**Decision:** Use `tag: logs` frontmatter property to identify logstream files

**Rationale:**
- Leverages Obsidian's metadata cache (fast)
- No need to parse file content for indexing
- Works with existing tag systems
- Users can query with Dataview
- Standardized approach

**Alternative Considered:**
- File naming convention - Less flexible
- Custom property - Adds complexity
- Folder structure - Too restrictive

---

### 5. Event-Driven Cache Invalidation

**Decision:** Invalidate cache on file change events, rebuild on demand

**Rationale:**
- Ensures data freshness
- Optimal performance (no polling)
- Obsidian provides reliable events
- Lazy loading for large vaults
- Memory efficient

**Alternative Considered:**
- Polling - Wasteful, introduces lag
- Never invalidate - Stale data risk
- TTL-based - Complexity without clear benefit

---

### 6. Component-Based UI Architecture

**Decision:** Use `MarkdownRenderChild` for lifecycle management

**Rationale:**
- Automatic cleanup of event listeners
- Proper resource management
- Obsidian-native pattern
- Prevents memory leaks
- Child component support

**Alternative Considered:**
- Manual DOM management - Error-prone
- React/Svelte - Adds bundle size, complexity for this use case
- Plain classes - Missing lifecycle hooks

---

## API Usage Map

### Feature → API Mapping

| Feature | Primary APIs | File Reference |
|---------|--------------|----------------|
| **Index logstream files** | `Vault.getMarkdownFiles()`, `MetadataCache.getFileCache()`, `parseFrontMatterTags()` | `/Reference/TypeScript API/Vault/getMarkdownFiles.md` |
| **Parse log entries** | `parseYaml()`, Regular expressions | `/Reference/TypeScript API/parseYaml.md` |
| **Add log entry** | `Vault.process()`, `Editor.replaceRange()` | `/Reference/TypeScript API/Vault/process.md` |
| **Render in Reading View** | `registerMarkdownCodeBlockProcessor()`, `MarkdownRenderChild` | `/Plugins/Editor/Markdown post processing.md` |
| **Render in Live Preview** | `registerEditorExtension()`, `ViewPlugin`, `WidgetType` | `/Plugins/Editor/Editor extensions.md` |
| **Dashboard view** | `registerView()`, `ItemView`, `WorkspaceLeaf` | `/Plugins/User interface/Views.md` |
| **Search functionality** | String.prototype methods, Array.filter() | - |
| **Sort logs** | Array.sort() | - |
| **File change detection** | `Vault.on('modify')`, `MetadataCache.on('changed')` | `/Reference/TypeScript API/MetadataCache/on('changed').md` |
| **Settings persistence** | `Plugin.loadData()`, `Plugin.saveData()` | `/Reference/TypeScript API/Plugin/loadData.md` |
| **Event cleanup** | `Component.registerEvent()`, `Component.registerDomEvent()` | `/Reference/TypeScript API/Component.md` |
| **Date formatting** | `Date.toLocaleString()`, date-fns library | - |
| **Frontmatter updates** | `FileManager.processFrontMatter()` | `/Reference/TypeScript API/FileManager/processFrontMatter.md` |
| **CSS theming** | CSS variables (`--background-primary`, etc.) | `/Reference/CSS variables/About styling.md` |

---

## Data Flow Diagrams

### Adding a Log Entry

```
User types in quick-add input
         │
         ▼
InlineLogWidget.handleAdd()
         │
         ├─── Create LogEntry object
         │    (timestamp: now, message: input)
         │
         ▼
LogStreamManager.addLogEntry(file, entry)
         │
         ├─── LogParser.serializeLogEntry(entry)
         │    Returns: "timestamp: ...\n---\nMessage"
         │
         ▼
Vault.process(file, content => {
    return LogParser.insertLogEntry(content, entry)
})
         │
         ├─── Atomic file modification
         │
         ▼
Vault fires 'modify' event
         │
         ├─── LogStreamManager hears event
         │    Invalidates cache for file
         │
         ▼
InlineLogWidget hears event
         │
         ├─── Calls refresh()
         │    Reloads logs from manager
         │    Re-renders UI
         │
         ▼
LogStreamDashboard hears event (if open)
         │
         ├─── Calls refresh()
         │    Reloads all logs
         │    Re-renders dashboard
         │
         ▼
UI updated, entry visible
```

### Loading Dashboard

```
User clicks ribbon icon
         │
         ▼
Plugin.activateDashboard()
         │
         ├─── Check if view already exists
         │    workspace.getLeavesOfType(VIEW_TYPE)
         │
         ├─── If not, create new leaf
         │    workspace.getRightLeaf(false)
         │    leaf.setViewState({ type: VIEW_TYPE })
         │
         ▼
LogStreamDashboard.onOpen()
         │
         ├─── Call loadLogs()
         │
         ▼
LogStreamManager.getAllLogs()
         │
         ├─── Iterate logstreamIndex
         │    For each file:
         │
         ├─── Check cache
         │    CacheManager.get(filePath)
         │
         ├─── If cache miss:
         │    │
         │    ├─── Vault.cachedRead(file)
         │    ├─── LogParser.parseLogsSection()
         │    ├─── LogParser.parseLogEntries()
         │    └─── CacheManager.set(filePath, entries)
         │
         ├─── Aggregate all entries
         │    Attach file reference to each entry
         │
         ▼
Sort by timestamp (desc)
         │
         ▼
Dashboard.render()
         │
         ├─── Group by file (if enabled)
         ├─── Render each group header
         ├─── Render each log entry
         │
         ▼
Dashboard displayed to user
```

---

## Performance Considerations

### 1. Lazy Loading Strategy

**Problem:** Loading all logs from all files on startup is slow for large vaults

**Solution:**
- Build file index only (frontmatter check) on startup
- Parse log entries on-demand when file accessed
- Cache parsed results
- Use `onLayoutReady()` to defer initialization

**Implementation:**
```typescript
async buildIndex() {
  // Only check frontmatter, don't parse logs yet
  const files = this.app.vault.getMarkdownFiles();
  for (const file of files) {
    const cache = this.app.metadataCache.getFileCache(file);
    if (this.isLogstreamFile(cache)) {
      this.logstreamIndex.set(file.path, {
        file,
        lastUpdated: file.stat.mtime,
        entryCount: 0  // Not parsed yet
      });
    }
  }
}

async getLogsForFile(file: TFile): Promise<LogEntry[]> {
  // Check cache first
  if (this.logsCache.has(file.path)) {
    return this.logsCache.get(file.path)!;
  }

  // Parse on demand
  const content = await this.app.vault.cachedRead(file);
  const logs = LogParser.parseLogEntries(content);
  this.logsCache.set(file.path, logs);
  return logs;
}
```

---

### 2. Viewport-Based Rendering (Live Preview)

**Problem:** Rendering widgets for entire document is wasteful

**Solution:**
- Use ViewPlugin with visible ranges
- Only create decorations in viewport
- Rebuild when viewport changes

---

### 3. Debounced Index Rebuilds

**Problem:** Rapid file changes trigger excessive rebuilds

**Solution:**
- Debounce rebuild operations
- Use granular cache invalidation for single files
- Batch updates when possible

---

### Performance Benchmarks

**Target Metrics:**
- Plugin load time: < 100ms
- Initial index build: < 1s (100 files), < 5s (1000 files)
- Single file parse: < 10ms (100 entries)
- Dashboard open: < 200ms (1000 total entries)
- Search query: < 50ms (cached), < 200ms (uncached)
- Widget render: < 50ms per widget

---

## Conclusion

This architecture provides a comprehensive foundation for the LogStream plugin with performance, reliability, extensibility, and excellent user experience