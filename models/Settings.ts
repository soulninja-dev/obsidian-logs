/**
 * LogStream plugin settings.
 *
 * These settings control the behavior and appearance of the LogStream plugin,
 * including date formatting, sorting preferences, UI customization, and performance limits.
 */
export interface LogStreamSettings {
	/**
	 * Date format string used for displaying timestamps.
	 * Uses date-fns format tokens.
	 *
	 * Common formats:
	 * - 'PPpp': Oct 8, 2024, 2:30:00 PM
	 * - 'yyyy-MM-dd HH:mm': 2024-10-08 14:30
	 * - 'MM/dd/yyyy h:mm a': 10/08/2024 2:30 PM
	 *
	 * @see https://date-fns.org/docs/format
	 */
	dateFormat: string;

	/**
	 * Default sort order for log entries.
	 * - 'desc': Newest entries first (descending)
	 * - 'asc': Oldest entries first (ascending)
	 */
	defaultSortOrder: 'asc' | 'desc';

	/**
	 * Placeholder text shown in the quick-add input field.
	 * This appears when the input is empty to guide users.
	 */
	quickAddPlaceholder: string;

	/**
	 * Preferred position for the LogStream dashboard view.
	 * - 'left': Dashboard opens in the left sidebar
	 * - 'right': Dashboard opens in the right sidebar
	 */
	dashboardPosition: 'left' | 'right';

	/**
	 * Maximum number of log entries allowed per file.
	 * This prevents performance issues from files with excessive log entries.
	 * When this limit is reached, older entries may need to be archived or removed.
	 */
	maxEntriesPerFile: number;
}

/**
 * Default settings for the LogStream plugin.
 * These values are used when the plugin is first installed or settings are reset.
 */
export const DEFAULT_SETTINGS: LogStreamSettings = {
	dateFormat: 'PPpp',
	defaultSortOrder: 'desc',
	quickAddPlaceholder: 'Add log entry...',
	dashboardPosition: 'right',
	maxEntriesPerFile: 1000
};
