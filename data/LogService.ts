import { App, TFile } from 'obsidian';
import { LogEntry } from '../models';
import { LogParser } from './LogParser';
import { CacheManager } from './CacheManager';

/**
 * LogService - Simple service for reading and writing log entries
 *
 * Provides a lightweight API for:
 * - Reading log entries from files (with caching)
 * - Adding new log entries to files
 *
 * No indexing, no file watching - just pure read/write with smart caching.
 */
export class LogService {
	private app: App;
	private cacheManager: CacheManager;

	constructor(app: App) {
		this.app = app;
		this.cacheManager = new CacheManager();
	}

	/**
	 * Get log entries for a specific file.
	 * Uses cache when possible; parses file content on cache miss.
	 *
	 * @param file - The file to get logs from
	 * @returns Array of log entries with file references attached
	 * @throws Error if file reading or parsing fails
	 */
	async getLogsForFile(file: TFile): Promise<LogEntry[]> {
		try {
			// Check cache first
			const cached = this.cacheManager.get(file);
			if (cached !== null) {
				// Attach file reference to each entry
				return cached.map(entry => ({
					...entry,
					file: file
				}));
			}

			// Cache miss - read and parse file
			const content = await this.app.vault.cachedRead(file);
			const logsSection = LogParser.parseLogsSection(content);

			let entries: LogEntry[] = [];
			if (logsSection) {
				entries = LogParser.parseLogEntries(logsSection.content);
			}

			// Cache the parsed entries
			this.cacheManager.set(file, entries);

			// Attach file reference to each entry
			return entries.map(entry => ({
				...entry,
				file: file
			}));
		} catch (error) {
			console.error(`Failed to get logs for file ${file.path}:`, error);
			throw error;
		}
	}

	/**
	 * Add a new log entry to a file.
	 * Uses atomic write operation and invalidates cache.
	 *
	 * @param file - The file to add the entry to
	 * @param entry - The log entry to add
	 * @throws Error if write operation fails
	 */
	async addLogEntry(file: TFile, entry: LogEntry): Promise<void> {
		try {
			// Use vault.process for atomic write
			await this.app.vault.process(file, (content) => {
				return LogParser.insertLogEntry(content, entry, 'end');
			});

			// Invalidate cache after write
			this.cacheManager.invalidate(file.path);
		} catch (error) {
			console.error(`Failed to add log entry to ${file.path}:`, error);
			throw error;
		}
	}

	/**
	 * Clear all cached data.
	 * Should be called during plugin unload.
	 */
	clear(): void {
		this.cacheManager.clear();
	}
}
