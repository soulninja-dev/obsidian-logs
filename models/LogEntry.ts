import { TFile } from 'obsidian';

/**
 * Represents a single log entry.
 *
 * Log entries are stored in markdown files with frontmatter tag `logs`.
 * Each entry consists of a timestamp and message, and may include additional metadata.
 * During aggregation across files, the source file reference is added.
 */
export interface LogEntry {
	/**
	 * ISO 8601 formatted timestamp indicating when the log entry was created.
	 * Example: "2024-10-08T14:30:00.000Z"
	 */
	timestamp: string;

	/**
	 * The log message content.
	 * This is the main text of the log entry.
	 */
	message: string;

	/**
	 * Reference to the source file containing this log entry.
	 * This field is added during aggregation when logs from multiple files are combined.
	 * Optional because individual file logs don't need this reference.
	 */
	file?: TFile;

	/**
	 * Additional metadata associated with the log entry.
	 * Can contain arbitrary key-value pairs for extensibility.
	 */
	metadata?: Record<string, any>;
}
