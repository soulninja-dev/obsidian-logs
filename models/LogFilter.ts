import { TFile } from 'obsidian';

/**
 * Filter criteria for querying and filtering log entries.
 *
 * This interface defines the various filters that can be applied when
 * retrieving logs from the LogStream system. All fields are optional,
 * allowing for flexible filtering combinations.
 */
export interface LogFilter {
	/**
	 * Search query to filter log messages.
	 * When provided, only log entries whose message contains this string will be included.
	 * The search is typically case-insensitive.
	 */
	searchQuery?: string;

	/**
	 * Start date for filtering log entries by timestamp.
	 * Only log entries with timestamps on or after this date will be included.
	 */
	dateFrom?: Date;

	/**
	 * End date for filtering log entries by timestamp.
	 * Only log entries with timestamps on or before this date will be included.
	 */
	dateTo?: Date;

	/**
	 * Filter logs to only those from specific files.
	 * When provided, only log entries from these files will be included.
	 * Useful for viewing logs from a subset of all logstream files.
	 */
	files?: TFile[];
}
