import { MarkdownRenderChild, TFile } from 'obsidian';
import { LogEntry, LogStreamSettings } from '../models';
import { LogService } from '../data/LogService';

/**
 * InlineLogWidget - Renders log stream UI within notes
 *
 * This widget is used in Reading View to display interactive log streams
 * wherever `<logs></logs>` tags appear in a note. It provides:
 * - Quick-add input for creating new log entries
 * - Search and sort controls
 * - Formatted display of log entries with timestamps
 * - Real-time updates when logs change
 *
 * **Architecture:**
 * - Extends MarkdownRenderChild for automatic lifecycle management
 * - Uses registerEvent/registerDomEvent for automatic event cleanup
 * - Maintains local state for search query and sort order
 * - Listens to vault events for automatic refresh
 *
 * **Usage:**
 * This class is instantiated by the ReadingViewProcessor when it encounters
 * a logs block in markdown. It should not be instantiated directly.
 */
export class InlineLogWidget extends MarkdownRenderChild {
	private file: TFile;
	private service: LogService;
	private settings: LogStreamSettings;

	/**
	 * All log entries from the file (unfiltered)
	 */
	private logs: LogEntry[] = [];

	/**
	 * Filtered and sorted log entries for display
	 */
	private filteredLogs: LogEntry[] = [];

	/**
	 * Current search query
	 */
	private searchQuery: string = '';

	/**
	 * Current sort order (desc = newest first, asc = oldest first)
	 */
	private sortOrder: 'asc' | 'desc';

	/**
	 * Create a new InlineLogWidget
	 *
	 * @param containerEl - The DOM element to render into
	 * @param file - The file containing this log widget
	 * @param service - The LogService instance
	 * @param settings - Plugin settings
	 */
	constructor(
		containerEl: HTMLElement,
		file: TFile,
		service: LogService,
		settings: LogStreamSettings
	) {
		super(containerEl);
		this.file = file;
		this.service = service;
		this.settings = settings;
		this.sortOrder = settings.defaultSortOrder;
	}

	/**
	 * Called when the widget is loaded.
	 * Initializes the UI and sets up event listeners.
	 */
	async onload(): Promise<void> {
		this.containerEl.empty();
		this.containerEl.addClass('logstream-container');

		await this.loadLogs();
		this.render();

		// Listen for file modifications to refresh the widget
		// Access app through the manager since MarkdownRenderChild doesn't expose it directly
		const vaultModifyRef = this.service['app'].vault.on('modify', (file: TFile) => {
			if (file.path === this.file.path) {
				this.refresh();
			}
		});
		this.registerEvent(vaultModifyRef);
	}

	/**
	 * Load log entries from the file via the manager.
	 * Applies filters after loading.
	 */
	private async loadLogs(): Promise<void> {
		try {
			this.logs = await this.service.getLogsForFile(this.file);
			this.applyFilters();
		} catch (error) {
			console.error('Failed to load logs:', error);
			this.logs = [];
			this.filteredLogs = [];
		}
	}

	/**
	 * Apply search query and sort order to the logs.
	 * Updates filteredLogs with the results.
	 */
	private applyFilters(): void {
		let filtered = [...this.logs];

		// Apply search filter
		if (this.searchQuery) {
			const query = this.searchQuery.toLowerCase();
			filtered = filtered.filter(log =>
				log.message.toLowerCase().includes(query)
			);
		}

		// Apply sort order
		filtered.sort((a, b) => {
			const aTime = new Date(a.timestamp).getTime();
			const bTime = new Date(b.timestamp).getTime();
			return this.sortOrder === 'desc' ? bTime - aTime : aTime - bTime;
		});

		this.filteredLogs = filtered;
	}

	/**
	 * Render the complete widget UI.
	 * Clears and rebuilds all UI elements.
	 */
	private render(): void {
		this.containerEl.empty();

		// Header with quick-add and controls
		const header = this.containerEl.createDiv('logstream-header');
		this.renderQuickAdd(header);
		this.renderControls(header);

		// Log entries container
		const entriesContainer = this.containerEl.createDiv('logstream-entries');
		this.renderEntries(entriesContainer);
	}

	/**
	 * Re-render only the entries section without affecting the controls.
	 * This prevents the search input from losing focus during filtering.
	 */
	private renderEntriesOnly(): void {
		const entriesContainer = this.containerEl.querySelector('.logstream-entries') as HTMLElement;
		if (!entriesContainer) {
			// Fallback to full render if container doesn't exist
			this.render();
			return;
		}

		entriesContainer.empty();
		this.renderEntries(entriesContainer);
	}

	/**
	 * Render the quick-add input interface.
	 * Creates an input field and add button for creating new log entries.
	 *
	 * @param container - The container element to render into
	 */
	private renderQuickAdd(container: HTMLElement): void {
		const quickAddContainer = container.createDiv('logstream-quick-add');

		const textarea = quickAddContainer.createEl('textarea', {
			placeholder: this.settings.quickAddPlaceholder + ' (Cmd/Ctrl+Enter to submit)',
			cls: 'logstream-quick-input'
		});

		const addBtn = quickAddContainer.createEl('button', {
			text: 'Add',
			cls: 'logstream-quick-btn'
		});

		// Handle add button click
		this.registerDomEvent(addBtn, 'click', async () => {
			await this.handleAddEntry(textarea);
		});

		// Handle Cmd/Ctrl+Enter to submit, Enter for newline
		this.registerDomEvent(textarea, 'keydown', async (e: KeyboardEvent) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				await this.handleAddEntry(textarea);
			}
		});
	}

	/**
	 * Handle adding a new log entry.
	 * Validates input, creates entry, and refreshes the widget.
	 *
	 * @param input - The textarea element containing the log message
	 */
	private async handleAddEntry(input: HTMLTextAreaElement): Promise<void> {
		const message = input.value.trim();
		if (!message) {
			return;
		}

		try {
			const entry: LogEntry = {
				timestamp: new Date().toISOString(),
				message
			};

			await this.service.addLogEntry(this.file, entry);
			input.value = '';
			await this.refresh();
		} catch (error) {
			console.error('Failed to add log entry:', error);
			// Note: Could add user-facing error notification here
		}
	}

	/**
	 * Render the search and sort controls.
	 * Creates search input and sort toggle button.
	 *
	 * @param container - The container element to render into
	 */
	private renderControls(container: HTMLElement): void {
		const controls = container.createDiv('logstream-controls');

		// Search input
		const searchInput = controls.createEl('input', {
			type: 'text',
			placeholder: 'Search logs...',
			cls: 'logstream-search',
			value: this.searchQuery
		});

		this.registerDomEvent(searchInput, 'input', (e: Event) => {
			this.searchQuery = (e.target as HTMLInputElement).value;
			this.applyFilters();
			this.renderEntriesOnly();
		});

		// Sort toggle button
		const sortBtn = controls.createEl('button', {
			text: this.sortOrder === 'desc' ? '↓ Newest' : '↑ Oldest',
			cls: 'logstream-sort-btn'
		});

		this.registerDomEvent(sortBtn, 'click', () => {
			this.sortOrder = this.sortOrder === 'desc' ? 'asc' : 'desc';
			sortBtn.setText(this.sortOrder === 'desc' ? '↓ Newest' : '↑ Oldest');
			this.applyFilters();
			this.renderEntriesOnly();
		});
	}

	/**
	 * Render the log entries list.
	 * Displays filtered and sorted log entries with timestamps.
	 *
	 * @param container - The container element to render into
	 */
	private renderEntries(container: HTMLElement): void {
		if (this.filteredLogs.length === 0) {
			container.createEl('p', {
				text: this.logs.length === 0
					? 'No log entries yet'
					: 'No matching entries',
				cls: 'logstream-empty'
			});
			return;
		}

		for (let i = 0; i < this.filteredLogs.length; i++) {
			const log = this.filteredLogs[i];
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
			if (i < this.filteredLogs.length - 1) {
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
		// For now, using a sensible default format
		return date.toLocaleString('en-US', {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hour12: true
		});
	}

	/**
	 * Refresh the widget by reloading logs and re-rendering.
	 * Called when the file changes or when a new entry is added.
	 */
	private async refresh(): Promise<void> {
		await this.loadLogs();
		this.render();
	}

	/**
	 * Called when the widget is unloaded.
	 * Cleanup is handled automatically by MarkdownRenderChild.
	 */
	onunload(): void {
		// Event listeners registered with registerEvent and registerDomEvent
		// are automatically cleaned up by the base class
	}
}
