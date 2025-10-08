import {
	TFile,
	editorLivePreviewField,
} from 'obsidian';
import {
	syntaxTree,
} from '@codemirror/language';
import {
	RangeSetBuilder,
} from '@codemirror/state';
import {
	Decoration,
	DecorationSet,
	EditorView,
	PluginSpec,
	PluginValue,
	ViewPlugin,
	ViewUpdate,
	WidgetType,
} from '@codemirror/view';
import LogStreamPlugin from '../main';
import { LogEntry } from '../models';

/**
 * LogStreamWidget - CodeMirror 6 widget for rendering log streams in Live Preview
 *
 * This widget creates an interactive log stream UI within the editor when a
 * ```logs code block is encountered. It provides the same functionality as
 * InlineLogWidget but optimized for CodeMirror 6's widget system.
 *
 * **Architecture:**
 * - Extends WidgetType for CodeMirror 6 compatibility
 * - Creates a self-contained DOM structure with event handlers
 * - Uses the LogStreamManager to fetch and update logs
 * - Matches the styling of Reading View widgets
 *
 * **Lifecycle:**
 * - Created when buildDecorations() encounters a logs block
 * - toDOM() is called to generate the widget's HTML
 * - Widget is destroyed when the decoration is removed
 */
class LogStreamWidget extends WidgetType {
	constructor(
		private plugin: LogStreamPlugin,
		private file: TFile
	) {
		super();
	}

	/**
	 * Generate the DOM element for this widget.
	 * Creates a complete log stream interface with quick-add, search, and entries.
	 *
	 * @param view - The editor view
	 * @returns The HTML element to display
	 */
	toDOM(view: EditorView): HTMLElement {
		// Create main container
		const container = document.createElement('div');
		container.className = 'logstream-container';

		// Create header section
		const header = container.createDiv('logstream-header');

		// Quick-add section
		const quickAddContainer = header.createDiv('logstream-quick-add');
		const input = quickAddContainer.createEl('input', {
			type: 'text',
			placeholder: this.plugin.settings.quickAddPlaceholder,
			cls: 'logstream-quick-input'
		});

		const addBtn = quickAddContainer.createEl('button', {
			text: 'Add',
			cls: 'logstream-quick-btn'
		});

		// Handle add button click
		addBtn.addEventListener('click', async () => {
			await this.handleAddEntry(input, container);
		});

		// Handle Enter key in input
		input.addEventListener('keydown', async (e: KeyboardEvent) => {
			if (e.key === 'Enter') {
				e.preventDefault();
				await this.handleAddEntry(input, container);
			}
		});

		// Controls section (search and sort)
		const controls = header.createDiv('logstream-controls');

		const searchInput = controls.createEl('input', {
			type: 'text',
			placeholder: 'Search logs...',
			cls: 'logstream-search'
		});

		const sortBtn = controls.createEl('button', {
			text: this.plugin.settings.defaultSortOrder === 'desc' ? '↓ Newest' : '↑ Oldest',
			cls: 'logstream-sort-btn'
		});

		// Entries container
		const entriesContainer = container.createDiv('logstream-entries');

		// State management for search and sort
		let searchQuery = '';
		let sortOrder = this.plugin.settings.defaultSortOrder;

		// Load and render initial logs
		this.loadAndRenderLogs(entriesContainer, searchQuery, sortOrder);

		// Search input handler
		searchInput.addEventListener('input', (e: Event) => {
			searchQuery = (e.target as HTMLInputElement).value;
			this.loadAndRenderLogs(entriesContainer, searchQuery, sortOrder);
		});

		// Sort button handler
		sortBtn.addEventListener('click', () => {
			sortOrder = sortOrder === 'desc' ? 'asc' : 'desc';
			sortBtn.textContent = sortOrder === 'desc' ? '↓ Newest' : '↑ Oldest';
			this.loadAndRenderLogs(entriesContainer, searchQuery, sortOrder);
		});

		return container;
	}

	/**
	 * Handle adding a new log entry.
	 * Validates input, creates entry, and refreshes the widget.
	 *
	 * @param input - The input element containing the log message
	 * @param container - The widget container to refresh
	 */
	private async handleAddEntry(input: HTMLInputElement, container: HTMLElement): Promise<void> {
		const message = input.value.trim();
		if (!message) {
			return;
		}

		try {
			const entry: LogEntry = {
				timestamp: new Date().toISOString(),
				message
			};

			await this.plugin.logService.addLogEntry(this.file, entry);
			input.value = '';

			// Refresh the entries container
			const entriesContainer = container.querySelector('.logstream-entries');
			if (entriesContainer instanceof HTMLElement) {
				this.loadAndRenderLogs(entriesContainer, '', this.plugin.settings.defaultSortOrder);
			}
		} catch (error) {
			console.error('Failed to add log entry:', error);
		}
	}

	/**
	 * Load logs from the manager and render them.
	 * Applies search filter and sort order.
	 *
	 * @param container - The container to render entries into
	 * @param searchQuery - The current search query
	 * @param sortOrder - The current sort order
	 */
	private async loadAndRenderLogs(
		container: HTMLElement,
		searchQuery: string,
		sortOrder: 'asc' | 'desc'
	): Promise<void> {
		try {
			// Get logs from manager
			let logs = await this.plugin.logService.getLogsForFile(this.file);

			// Apply search filter
			if (searchQuery) {
				const query = searchQuery.toLowerCase();
				logs = logs.filter(log => log.message.toLowerCase().includes(query));
			}

			// Apply sort order
			logs.sort((a, b) => {
				const aTime = new Date(a.timestamp).getTime();
				const bTime = new Date(b.timestamp).getTime();
				return sortOrder === 'desc' ? bTime - aTime : aTime - bTime;
			});

			// Render entries
			this.renderEntries(container, logs);
		} catch (error) {
			console.error('Failed to load logs:', error);
			container.empty();
			container.createEl('p', {
				text: 'Error loading logs',
				cls: 'logstream-empty'
			});
		}
	}

	/**
	 * Render the log entries list.
	 * Displays entries with timestamps and messages.
	 *
	 * @param container - The container to render into
	 * @param logs - The log entries to render
	 */
	private renderEntries(container: HTMLElement, logs: LogEntry[]): void {
		container.empty();

		if (logs.length === 0) {
			container.createEl('p', {
				text: 'No log entries yet',
				cls: 'logstream-empty'
			});
			return;
		}

		for (let i = 0; i < logs.length; i++) {
			const log = logs[i];
			const entryEl = container.createDiv('logstream-entry');

			// Timestamp
			entryEl.createEl('div', {
				text: this.formatTimestamp(log.timestamp),
				cls: 'logstream-timestamp'
			});

			// Message
			entryEl.createEl('div', {
				text: log.message,
				cls: 'logstream-message'
			});

			// Separator between entries (except for last entry)
			if (i < logs.length - 1) {
				container.createEl('hr', { cls: 'logstream-separator' });
			}
		}
	}

	/**
	 * Format a timestamp for display.
	 * Uses the configured date format from settings.
	 *
	 * @param iso - ISO 8601 timestamp string
	 * @returns Formatted timestamp string
	 */
	private formatTimestamp(iso: string): string {
		const date = new Date(iso);

		// Basic formatting using toLocaleString
		// In a full implementation, you could use date-fns with settings.dateFormat
		return date.toLocaleString('en-US', {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hour12: true
		});
	}
}

/**
 * LivePreviewPlugin - CodeMirror 6 ViewPlugin for log stream decorations
 *
 * This plugin scans the visible viewport for ```logs code blocks and replaces
 * them with interactive LogStreamWidget instances.
 *
 * **Architecture:**
 * - Implements PluginValue for CodeMirror 6 lifecycle
 * - Uses syntaxTree() to parse the document structure
 * - Only processes visible ranges for performance
 * - Rebuilds decorations when document or viewport changes
 *
 * **Performance:**
 * - Viewport-based rendering (only visible content)
 * - Efficient decoration rebuilding on changes
 * - Minimal overhead when no logs blocks are visible
 */
class LivePreviewPlugin implements PluginValue {
	decorations: DecorationSet;

	constructor(
		private view: EditorView,
		private plugin: LogStreamPlugin
	) {
		this.decorations = this.buildDecorations(view);
	}

	/**
	 * Update the plugin when the editor changes.
	 * Rebuilds decorations when the document or viewport changes.
	 *
	 * @param update - The view update event
	 */
	update(update: ViewUpdate): void {
		// Only rebuild decorations if the document changed, viewport changed,
		// or Live Preview mode changed
		if (update.docChanged || update.viewportChanged || this.livePreviewChanged(update)) {
			this.decorations = this.buildDecorations(update.view);
		}
	}

	/**
	 * Check if Live Preview mode was toggled.
	 * We only want to show widgets in Live Preview mode.
	 *
	 * @param update - The view update event
	 * @returns True if Live Preview mode changed
	 */
	private livePreviewChanged(update: ViewUpdate): boolean {
		const oldIsLivePreview = update.startState.field(editorLivePreviewField);
		const newIsLivePreview = update.state.field(editorLivePreviewField);
		return oldIsLivePreview !== newIsLivePreview;
	}

	/**
	 * Build decorations for all visible logs blocks.
	 * Scans the syntax tree for code blocks with 'logs' language.
	 *
	 * @param view - The editor view
	 * @returns A set of decorations to apply
	 */
	buildDecorations(view: EditorView): DecorationSet {
		const builder = new RangeSetBuilder<Decoration>();

		// Only show widgets in Live Preview mode
		const isLivePreview = view.state.field(editorLivePreviewField);
		if (!isLivePreview) {
			return builder.finish();
		}

		// Get the current file
		const file = this.getCurrentFile(view);
		if (!file) {
			return builder.finish();
		}

		// Iterate over visible ranges for performance
		for (const { from, to } of view.visibleRanges) {
			syntaxTree(view.state).iterate({
				from,
				to,
				enter: (node) => {
					// Look for code blocks (fenced code blocks in markdown)
					// The structure is: HyperMD-codeblock-begin > HyperMD-codeblock-bg > ...
					// We want to find the codeblock info (language identifier)
					if (node.type.name === 'HyperMD-codeblock-begin') {
						// Get the language info from the first line
						const firstLine = view.state.doc.lineAt(node.from);
						const lineText = firstLine.text;

						// Check if this is a ```logs block
						if (lineText.includes('```logs')) {
							// Find the end of the code block
							let endPos = node.to;
							let currentNode = node.node.nextSibling;

							while (currentNode) {
								if (currentNode.type.name === 'HyperMD-codeblock-end') {
									endPos = currentNode.to;
									break;
								}
								currentNode = currentNode.nextSibling;
							}

							// Create a widget decoration that replaces the entire code block
							const widget = Decoration.replace({
								widget: new LogStreamWidget(this.plugin, file),
								block: true,
							});

							builder.add(node.from, endPos, widget);
						}
					}
				},
			});
		}

		return builder.finish();
	}

	/**
	 * Get the current file being edited.
	 * Extracts the file from the editor view's state.
	 *
	 * @param view - The editor view
	 * @returns The current file or null
	 */
	private getCurrentFile(view: EditorView): TFile | null {
		// Access the file through the view's state
		// This is a bit of a hack, but it's the standard way to get the file in Obsidian
		const state = view.state as any;

		// The file is stored in the state by Obsidian
		if (state.file && state.file instanceof TFile) {
			return state.file;
		}

		return null;
	}

	/**
	 * Cleanup when the plugin is destroyed.
	 * No cleanup needed for this plugin.
	 */
	destroy(): void {
		// No cleanup needed
	}
}

/**
 * Create the Live Preview extension for the LogStream plugin.
 * This extension renders interactive log widgets in Live Preview mode.
 *
 * @param plugin - The LogStream plugin instance
 * @returns An array of CodeMirror 6 extensions
 */
export function createLivePreviewExtension(plugin: LogStreamPlugin) {
	const pluginSpec: PluginSpec<LivePreviewPlugin> = {
		decorations: (value: LivePreviewPlugin) => value.decorations,
	};

	return ViewPlugin.fromClass(
		class extends LivePreviewPlugin {
			constructor(view: EditorView) {
				super(view, plugin);
			}
		},
		pluginSpec
	);
}
