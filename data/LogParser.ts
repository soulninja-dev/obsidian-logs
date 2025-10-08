import type { LogEntry } from '../models';

/**
 * LogParser - Core parser for LogStream plugin
 *
 * Handles parsing and serialization of log entries within ```logs code blocks.
 * Log entries are stored as JSON array for robust multi-line support.
 *
 * Format:
 * ```logs
 * [
 *   {
 *     "timestamp": "2024-10-08T14:30:00.000Z",
 *     "message": "Log message here\nwith newlines"
 *   },
 *   {
 *     "timestamp": "2024-10-08T15:45:00.000Z",
 *     "message": "Another log message"
 *   }
 * ]
 * ```
 */
export class LogParser {
	/** Regular expression to match ```logs code blocks */
	static readonly LOGS_REGEX = /```logs\n([\s\S]*?)\n```/g;

	/**
	 * Parse logs section from file content.
	 * Returns the logs section content and its position in the file.
	 *
	 * @param content - Full file content to parse
	 * @returns Object with logs content and offsets, or null if no logs section found
	 */
	static parseLogsSection(content: string): { content: string; startOffset: number; endOffset: number } | null {
		const regex = /```logs\n([\s\S]*?)\n```/;
		const match = regex.exec(content);

		if (!match) return null;

		return {
			content: match[1].trim(),
			startOffset: match.index,
			endOffset: match.index + match[0].length
		};
	}

	/**
	 * Parse log entries from logs section content.
	 * Parses JSON array of log entries.
	 *
	 * @param logsContent - Content from within ```logs code blocks
	 * @returns Array of parsed LogEntry objects
	 */
	static parseLogEntries(logsContent: string): LogEntry[] {
		if (!logsContent || logsContent.trim() === '') {
			return [];
		}

		try {
			const parsed = JSON.parse(logsContent);

			// Ensure we have an array
			if (!Array.isArray(parsed)) {
				console.warn('Logs content is not an array:', parsed);
				return [];
			}

			// Validate and convert to LogEntry objects
			return parsed.map((entry: any) => ({
				timestamp: entry.timestamp || new Date().toISOString(),
				message: entry.message || '',
				metadata: entry.metadata || { timestamp: entry.timestamp }
			}));
		} catch (e) {
			console.error('Failed to parse log entries JSON:', e);
			return [];
		}
	}

	/**
	 * Create a complete logs section with multiple entries.
	 * Serializes entries as JSON array and wraps in ```logs code block.
	 *
	 * @param entries - Array of LogEntry objects to serialize
	 * @returns Complete logs section as markdown string
	 */
	static createLogsSection(entries: LogEntry[]): string {
		if (!entries || entries.length === 0) {
			return '```logs\n[]\n```';
		}

		// Convert to simple objects for JSON serialization
		const jsonObjects = entries.map(entry => ({
			timestamp: entry.timestamp,
			message: entry.message
		}));

		// Pretty-print with 2-space indentation for readability
		const jsonString = JSON.stringify(jsonObjects, null, 2);
		return `\`\`\`logs\n${jsonString}\n\`\`\``;
	}

	/**
	 * Insert a log entry into file content.
	 * If a logs section exists, adds to it; otherwise creates a new section.
	 *
	 * @param content - Full file content
	 * @param entry - LogEntry to insert
	 * @param position - Where to insert: 'start' (top) or 'end' (bottom)
	 * @returns Updated file content
	 */
	static insertLogEntry(content: string, entry: LogEntry, position: 'start' | 'end' = 'end'): string {
		const section = this.parseLogsSection(content);

		if (!section) {
			// Create new logs section at the end of the file
			const separator = content.trim() ? '\n\n' : '';
			return content + separator + this.createLogsSection([entry]);
		}

		// Parse existing entries and add new one
		const existingEntries = this.parseLogEntries(section.content);

		const newEntries = position === 'end'
			? [...existingEntries, entry]
			: [entry, ...existingEntries];

		// Replace the logs section with updated content
		const before = content.substring(0, section.startOffset);
		const after = content.substring(section.endOffset);

		return before + this.createLogsSection(newEntries) + after;
	}
}
