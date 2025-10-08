import { ItemView, WorkspaceLeaf, TFile } from 'obsidian';
import { LogStreamManager } from '../managers/LogStreamManager';
import { LogStreamSettings } from '../models/Settings';
import { LogEntry } from '../models/LogEntry';

/**
 * View type identifier for the LogStream Dashboard.
 * Used for view registration and retrieval.
 */
export const VIEW_TYPE_LOGSTREAM = 'logstream-dashboard';

/**
 * LogStreamDashboard - Unified dashboard view for all log entries
 *
 * This view provides a centralized interface for viewing and managing
 * all log entries across the entire vault. It aggregates logs from all
 * logstream files and offers advanced filtering, searching, grouping,
 * and sorting capabilities.
 *
 * **Features:**
 * - Aggregate view of all logs across the vault
 * - Search functionality to filter logs by message content
 * - Multiple grouping options (by file, by date, or no grouping)
 * - Statistics display showing total entries and file count
 * - Click-to-navigate to source files
 * - Auto-refresh on vault changes
 *
 * **Usage:**
 * The dashboard is typically opened via a command or ribbon icon.
 * It displays in the workspace sidebar (left or right based on settings).
 */
export class LogStreamDashboard extends ItemView {
	private manager: LogStreamManager;
	private settings: LogStreamSettings;

	/**
	 * All log entries from all logstream files, sorted by timestamp.
	 */
	private allLogs: LogEntry[] = [];

	/**
	 * Filtered subset of logs based on current search query.
	 */
	private filteredLogs: LogEntry[] = [];

	/**
	 * Current search query string.
	 */
	private searchQuery: string = '';

	/**
	 * Current sort order for log entries.
	 * - 'timestamp': Sort by timestamp (newest first)
	 * - 'file': Sort by file path alphabetically
	 */
	private sortBy: 'timestamp' | 'file' = 'timestamp';

	/**
	 * Current grouping mode for log entries.
	 * - 'none': Flat list of all entries
	 * - 'file': Group entries by source file
	 * - 'date': Group entries by date
	 */
	private groupBy: 'none' | 'file' | 'date' = 'file';

	constructor(
		leaf: WorkspaceLeaf,
		manager: LogStreamManager,
		settings: LogStreamSettings
	) {
		super(leaf);
		this.manager = manager;
		this.settings = settings;
	}

	/**
	 * Get the unique view type identifier.
	 */
	getViewType(): string {
		return VIEW_TYPE_LOGSTREAM;
	}

	/**
	 * Get the display text shown in the view header.
	 */
	getDisplayText(): string {
		return 'Log Stream';
	}

	/**
	 * Get the icon name for this view.
	 * Uses Obsidian's built-in icon set.
	 */
	getIcon(): string {
		return 'list-ordered';
	}

	/**
	 * Called when the view is opened.
	 * Loads all logs and sets up event listeners.
	 */
	async onOpen(): Promise<void> {
		// Load initial data
		await this.loadLogs();

		// Render the view
		this.render();

		// Listen for vault changes to auto-refresh
		this.registerEvent(
			this.app.vault.on('modify', () => {
				this.refresh();
			})
		);

		this.registerEvent(
			this.app.vault.on('delete', () => {
				this.refresh();
			})
		);

		this.registerEvent(
			this.app.vault.on('rename', () => {
				this.refresh();
			})
		);
	}

	/**
	 * Called when the view is closed.
	 * Cleanup is handled automatically by registerEvent.
	 */
	async onClose(): Promise<void> {
		// Event listeners are automatically cleaned up by Component.onunload()
	}

	/**
	 * Load all log entries from the LogStreamManager.
	 * Applies initial filtering and sorting.
	 */
	private async loadLogs(): Promise<void> {
		try {
			console.log('[LogStream Dashboard] Loading logs...');
			this.allLogs = await this.manager.getAllLogs();
			console.log('[LogStream Dashboard] Loaded entries:', this.allLogs.length);

			// Calculate unique files
			const uniqueFiles = new Set(this.allLogs.map(log => log.file?.path).filter(path => path !== undefined));
			console.log('[LogStream Dashboard] Unique files with entries:', uniqueFiles.size);
			console.log('[LogStream Dashboard] File paths:', Array.from(uniqueFiles));

			this.applyFilters();
		} catch (error) {
			console.error('Failed to load logs for dashboard:', error);
			this.allLogs = [];
			this.filteredLogs = [];
		}
	}

	/**
	 * Apply current filters and sorting to the log entries.
	 * Updates the filteredLogs array based on searchQuery and sortBy settings.
	 */
	private applyFilters(): void {
		let filtered = [...this.allLogs];

		// Apply search filter
		if (this.searchQuery) {
			const query = this.searchQuery.toLowerCase();
			filtered = filtered.filter(log =>
				log.message.toLowerCase().includes(query)
			);
		}

		// Apply sorting
		if (this.sortBy === 'timestamp') {
			// Sort by timestamp descending (newest first)
			filtered.sort((a, b) => {
				const timeA = new Date(a.timestamp).getTime();
				const timeB = new Date(b.timestamp).getTime();
				return timeB - timeA;
			});
		} else if (this.sortBy === 'file') {
			// Sort by file path alphabetically
			filtered.sort((a, b) => {
				const pathA = a.file?.path || '';
				const pathB = b.file?.path || '';
				return pathA.localeCompare(pathB);
			});
		}

		this.filteredLogs = filtered;
	}

	/**
	 * Render the entire dashboard view.
	 * Clears and rebuilds the DOM structure.
	 */
	private render(): void {
		const container = this.contentEl;
		container.empty();
		container.addClass('logstream-dashboard');

		// Header
		const header = container.createDiv('logstream-dashboard-header');
		header.createEl('h4', { text: 'Log Stream Dashboard' });

		// Controls (search, grouping)
		this.renderControls(container);

		// Statistics
		this.renderStats(container);

		// Log entries (grouped or flat)
		this.renderGroupedEntries(container);
	}

	/**
	 * Re-render only the entries and stats sections without affecting the controls.
	 * This prevents the search input from losing focus during filtering.
	 */
	private renderEntriesOnly(): void {
		const container = this.contentEl;

		// Remove existing stats and entries
		const existingStats = container.querySelector('.logstream-stats');
		const existingEntries = container.querySelector('.logstream-dashboard-entries');

		if (!existingStats || !existingEntries) {
			// Fallback to full render if containers don't exist
			this.render();
			return;
		}

		// Remove old sections
		existingStats.remove();
		existingEntries.remove();

		// Re-render stats and entries
		this.renderStats(container);
		this.renderGroupedEntries(container);
	}

	/**
	 * Render the control panel with search and grouping options.
	 *
	 * @param container - The parent container element
	 */
	private renderControls(container: HTMLElement): void {
		const controls = container.createDiv('logstream-dashboard-controls');

		// Search input
		const searchInput = controls.createEl('input', {
			type: 'text',
			placeholder: 'Search all logs...',
			cls: 'logstream-search',
			value: this.searchQuery
		});

		this.registerDomEvent(searchInput, 'input', (e: Event) => {
			this.searchQuery = (e.target as HTMLInputElement).value;
			this.applyFilters();
			this.renderEntriesOnly();
		});

		// Group by selector
		const groupLabel = controls.createEl('label', {
			text: 'Group by: ',
			cls: 'logstream-group-label'
		});

		const groupSelect = controls.createEl('select', {
			cls: 'logstream-group-select'
		});

		const groupOptions = [
			{ value: 'none', label: 'None' },
			{ value: 'file', label: 'File' },
			{ value: 'date', label: 'Date' }
		];

		groupOptions.forEach(option => {
			const optionEl = groupSelect.createEl('option', {
				text: option.label,
				value: option.value
			});
			if (option.value === this.groupBy) {
				optionEl.selected = true;
			}
		});

		this.registerDomEvent(groupSelect, 'change', (e: Event) => {
			this.groupBy = (e.target as HTMLSelectElement).value as 'none' | 'file' | 'date';
			this.renderEntriesOnly();
		});

		groupLabel.appendChild(groupSelect);
	}

	/**
	 * Render statistics showing entry count and file count.
	 *
	 * @param container - The parent container element
	 */
	private renderStats(container: HTMLElement): void {
		const stats = container.createDiv('logstream-stats');

		const fileCount = this.manager.getLogstreamCount();
		const entryCount = this.filteredLogs.length;
		const totalEntries = this.allLogs.length;

		let statsText = '';
		if (this.searchQuery) {
			statsText = `${entryCount} of ${totalEntries} entries across ${fileCount} files`;
		} else {
			statsText = `${entryCount} entries across ${fileCount} files`;
		}

		stats.createEl('span', {
			text: statsText,
			cls: 'logstream-stats-text'
		});
	}

	/**
	 * Render log entries with grouping applied.
	 * Groups entries based on the current groupBy setting.
	 *
	 * @param container - The parent container element
	 */
	private renderGroupedEntries(container: HTMLElement): void {
		const entriesContainer = container.createDiv('logstream-dashboard-entries');

		// Empty state
		if (this.filteredLogs.length === 0) {
			const emptyMessage = this.searchQuery
				? 'No logs match your search'
				: 'No log entries yet';
			entriesContainer.createEl('p', {
				text: emptyMessage,
				cls: 'logstream-empty'
			});
			return;
		}

		// Render based on grouping mode
		if (this.groupBy === 'file') {
			this.renderGroupedByFile(entriesContainer);
		} else if (this.groupBy === 'date') {
			this.renderGroupedByDate(entriesContainer);
		} else {
			// No grouping - flat list
			this.filteredLogs.forEach(log => {
				this.renderLogEntry(entriesContainer, log);
			});
		}
	}

	/**
	 * Render log entries grouped by source file.
	 *
	 * @param container - The parent container element
	 */
	private renderGroupedByFile(container: HTMLElement): void {
		// Group logs by file path
		const byFile = new Map<string, LogEntry[]>();

		this.filteredLogs.forEach(log => {
			const filePath = log.file?.path || 'Unknown';
			if (!byFile.has(filePath)) {
				byFile.set(filePath, []);
			}
			byFile.get(filePath)!.push(log);
		});

		// Sort file paths alphabetically
		const sortedFiles = Array.from(byFile.keys()).sort();

		// Render each group
		sortedFiles.forEach(filePath => {
			const logs = byFile.get(filePath)!;
			const group = container.createDiv('logstream-group');

			// Group header
			const header = group.createEl('h5', {
				text: filePath,
				cls: 'logstream-group-header'
			});

			// Make header clickable to open file
			this.registerDomEvent(header, 'click', async () => {
				const file = this.app.vault.getAbstractFileByPath(filePath);
				if (file instanceof TFile) {
					const leaf = this.app.workspace.getLeaf(false);
					await leaf.openFile(file);
				}
			});

			// Add entry count badge
			const badge = header.createEl('span', {
				text: `${logs.length}`,
				cls: 'logstream-group-badge'
			});

			// Render logs in this group
			logs.forEach(log => this.renderLogEntry(group, log));
		});
	}

	/**
	 * Render log entries grouped by date.
	 *
	 * @param container - The parent container element
	 */
	private renderGroupedByDate(container: HTMLElement): void {
		// Group logs by date (YYYY-MM-DD)
		const byDate = new Map<string, LogEntry[]>();

		this.filteredLogs.forEach(log => {
			const date = new Date(log.timestamp);
			const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD
			if (!byDate.has(dateKey)) {
				byDate.set(dateKey, []);
			}
			byDate.get(dateKey)!.push(log);
		});

		// Sort dates in descending order (newest first)
		const sortedDates = Array.from(byDate.keys()).sort().reverse();

		// Render each group
		sortedDates.forEach(dateKey => {
			const logs = byDate.get(dateKey)!;
			const group = container.createDiv('logstream-group');

			// Format date for header
			const date = new Date(dateKey);
			const headerText = date.toLocaleDateString(undefined, {
				weekday: 'long',
				year: 'numeric',
				month: 'long',
				day: 'numeric'
			});

			// Group header
			const header = group.createEl('h5', {
				text: headerText,
				cls: 'logstream-group-header'
			});

			// Add entry count badge
			const badge = header.createEl('span', {
				text: `${logs.length}`,
				cls: 'logstream-group-badge'
			});

			// Render logs in this group
			logs.forEach(log => this.renderLogEntry(group, log));
		});
	}

	/**
	 * Render a single log entry.
	 *
	 * @param container - The parent container element
	 * @param log - The log entry to render
	 */
	private renderLogEntry(container: HTMLElement, log: LogEntry): void {
		const entryEl = container.createDiv('logstream-entry');

		// Timestamp
		const timestampEl = entryEl.createEl('div', {
			text: this.formatTimestamp(log.timestamp),
			cls: 'logstream-timestamp'
		});

		// Message
		const messageEl = entryEl.createEl('div', {
			text: log.message,
			cls: 'logstream-message'
		});

		// File path (only show if not grouped by file)
		if (this.groupBy !== 'file' && log.file) {
			const fileEl = entryEl.createEl('div', {
				text: log.file.path,
				cls: 'logstream-file-path'
			});

			// Make file path clickable
			this.registerDomEvent(fileEl, 'click', async () => {
				if (log.file) {
					const leaf = this.app.workspace.getLeaf(false);
					await leaf.openFile(log.file);
				}
			});
		}
	}

	/**
	 * Format a timestamp string for display.
	 * Uses locale string formatting for consistency.
	 *
	 * @param iso - ISO 8601 timestamp string
	 * @returns Formatted timestamp string
	 */
	private formatTimestamp(iso: string): string {
		try {
			const date = new Date(iso);
			// Use locale string for consistent formatting
			return date.toLocaleString(undefined, {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
				hour: '2-digit',
				minute: '2-digit'
			});
		} catch (error) {
			console.error('Failed to format timestamp:', iso, error);
			return iso;
		}
	}

	/**
	 * Refresh the dashboard by reloading logs and re-rendering.
	 * Called automatically when vault changes are detected.
	 */
	private async refresh(): Promise<void> {
		await this.loadLogs();
		this.render();
	}
}
