/**
 * LogStream plugin settings.
 *
 * These settings control the behavior and appearance of the LogStream plugin,
 * including date formatting, sorting preferences, UI customization, and performance limits.
 */
export interface LogStreamSettings {
	/**
	 * Date format string used for displaying timestamps.
	 * Use Luxon formatting style.
	 */
	dateFormat: string;

	/**
	 * Default sort order for log entries.
	 * - 'desc': Newest entries first (descending)
	 * - 'asc': Oldest entries first (ascending)
	 */
	defaultSortOrder: 'asc' | 'desc';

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
	dateFormat: 'ff',
	defaultSortOrder: 'desc',
	maxEntriesPerFile: 1000
};
