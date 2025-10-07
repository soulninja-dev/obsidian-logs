import { parseYaml, stringifyYaml } from 'obsidian';
import type { LogEntry } from '../models';

/**
 * LogParser - Core parser for LogStream plugin
 *
 * Handles parsing and serialization of log entries within <logs></logs> sections.
 * Log entries are stored with YAML metadata blocks separated by --- markers.
 *
 * Format:
 * <logs>
 * timestamp: 2024-10-08T14:30:00.000Z
 * ---
 * Log message here
 *
 * timestamp: 2024-10-08T15:45:00.000Z
 * ---
 * Another log message
 * </logs>
 */
export class LogParser {
	/** Regular expression to match <logs></logs> sections */
	static readonly LOGS_REGEX = /<logs>([\s\S]*?)<\/logs>/g;

	/** Separator between metadata and message blocks */
	static readonly ENTRY_SEPARATOR = '\n---\n';

	/**
	 * Parse logs section from file content.
	 * Returns the logs section content and its position in the file.
	 *
	 * @param content - Full file content to parse
	 * @returns Object with logs content and offsets, or null if no logs section found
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
	 * Parse log entries from logs section content.
	 * Splits content by ENTRY_SEPARATOR and parses each metadata/message pair.
	 *
	 * @param logsContent - Content from within <logs></logs> tags
	 * @returns Array of parsed LogEntry objects
	 */
	static parseLogEntries(logsContent: string): LogEntry[] {
		const entries: LogEntry[] = [];

		if (!logsContent || logsContent.trim() === '') {
			return entries;
		}

		// Split entries by double newline (blank line between entries)
		// Each entry is: metadata\n---\nmessage
		const rawEntries = logsContent.split(/\n\n+/);

		for (const rawEntry of rawEntries) {
			const trimmed = rawEntry.trim();
			if (!trimmed) continue;

			// Split into metadata and message by the separator
			const parts = trimmed.split(this.ENTRY_SEPARATOR);

			if (parts.length >= 2) {
				const metadataBlock = parts[0].trim();
				const messageBlock = parts.slice(1).join(this.ENTRY_SEPARATOR).trim();

				try {
					const entry = this.parseEntry(metadataBlock, messageBlock);
					if (entry) entries.push(entry);
				} catch (e) {
					console.error('Failed to parse log entry:', e);
				}
			}
		}

		return entries;
	}

	/**
	 * Parse a single log entry from metadata and message blocks.
	 *
	 * @param metadataBlock - YAML metadata block
	 * @param messageBlock - Log message text
	 * @returns Parsed LogEntry or null if invalid
	 */
	private static parseEntry(metadataBlock: string, messageBlock: string): LogEntry | null {
		if (!metadataBlock || !messageBlock) return null;

		try {
			// Parse YAML frontmatter
			const metadata = parseYaml(metadataBlock) as any;

			if (!metadata || typeof metadata !== 'object') {
				console.warn('Invalid metadata block:', metadataBlock);
				return null;
			}

			return {
				timestamp: metadata.timestamp || new Date().toISOString(),
				message: messageBlock,
				metadata: metadata
			};
		} catch (e) {
			console.error('Failed to parse YAML metadata:', e);
			return null;
		}
	}

	/**
	 * Serialize a log entry to markdown format.
	 * Creates a YAML metadata block followed by the separator and message.
	 *
	 * @param entry - LogEntry to serialize
	 * @returns Serialized markdown string
	 */
	static serializeLogEntry(entry: LogEntry): string {
		const metadata = {
			timestamp: entry.timestamp
		};

		const yamlBlock = stringifyYaml(metadata).trim();
		return `${yamlBlock}${this.ENTRY_SEPARATOR}${entry.message}`;
	}

	/**
	 * Create a complete logs section with multiple entries.
	 * Wraps serialized entries in <logs></logs> tags.
	 *
	 * @param entries - Array of LogEntry objects to serialize
	 * @returns Complete logs section as markdown string
	 */
	static createLogsSection(entries: LogEntry[]): string {
		if (!entries || entries.length === 0) {
			return '<logs>\n</logs>';
		}

		// Join entries with double newline (blank line separator)
		const serialized = entries.map(e => this.serializeLogEntry(e)).join('\n\n');
		return `<logs>\n${serialized}\n</logs>`;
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
		const serialized = this.serializeLogEntry(entry);

		if (!section) {
			// Create new logs section at the end of the file
			const separator = content.trim() ? '\n\n' : '';
			return content + separator + '<logs>\n' + serialized + '\n</logs>';
		}

		// Insert into existing logs section
		const before = content.substring(0, section.startOffset);
		const after = content.substring(section.endOffset);
		const logsContent = section.content;

		let newLogsContent: string;
		if (logsContent.trim() === '') {
			// Empty logs section - just add the entry
			newLogsContent = serialized;
		} else if (position === 'end') {
			// Append to end with blank line separator
			newLogsContent = logsContent + '\n\n' + serialized;
		} else {
			// Prepend to start with blank line separator
			newLogsContent = serialized + '\n\n' + logsContent;
		}

		return before + '<logs>\n' + newLogsContent + '\n</logs>' + after;
	}
}
