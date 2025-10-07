import { TFile } from 'obsidian';

/**
 * Metadata about a logstream file.
 *
 * This interface is used for indexing and caching logstream files.
 * It tracks essential information about each file that contains logs,
 * enabling efficient cache invalidation and quick lookups.
 */
export interface LogstreamMetadata {
	/**
	 * Reference to the logstream file.
	 * This is the actual TFile object from Obsidian's vault.
	 */
	file: TFile;

	/**
	 * Timestamp of when the file was last modified.
	 * This is the file's mtime (modification time) in milliseconds since epoch.
	 * Used to detect when cached log entries need to be refreshed.
	 */
	lastUpdated: number;

	/**
	 * Number of log entries in this file.
	 * This count is updated when the file is indexed or modified.
	 * Useful for displaying statistics and enforcing entry limits.
	 */
	entryCount: number;
}
