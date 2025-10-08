import { App, Component, TFile, parseFrontMatterTags } from 'obsidian';
import { LogEntry, LogstreamMetadata } from '../models';
import { LogParser } from '../data/LogParser';
import { CacheManager } from '../data/CacheManager';

/**
 * LogStreamManager - Centralized manager for logstream files and log entries
 *
 * This manager is responsible for:
 * - Indexing and tracking all logstream files in the vault
 * - Managing cached log entries with automatic invalidation
 * - Providing aggregated views of logs across files
 * - Handling file modifications, deletions, and renames
 *
 * **Architecture:**
 * - Extends Component for lifecycle management and event registration
 * - Uses CacheManager for efficient caching with staleness detection
 * - Maintains an in-memory index of logstream files
 * - Automatically wires up vault and metadata event listeners
 *
 * **Usage:**
 * ```typescript
 * const manager = new LogStreamManager(app);
 * await manager.initialize();
 *
 * // Get logs from a specific file
 * const logs = await manager.getLogsForFile(file);
 *
 * // Get all logs across all logstream files
 * const allLogs = await manager.getAllLogs();
 *
 * // Add a new log entry
 * await manager.addLogEntry(file, newEntry);
 * ```
 */
export class LogStreamManager extends Component {
	private app: App;

	/**
	 * Index mapping file paths to logstream metadata.
	 * Only files with frontmatter tag 'logs' are included.
	 */
	private logstreamIndex: Map<string, LogstreamMetadata>;

	/**
	 * Cache manager for parsed log entries.
	 * Provides automatic staleness detection based on file mtime.
	 */
	private cacheManager: CacheManager;

	/**
	 * Flag indicating whether the initial index has been built.
	 * Used to prevent operations before initialization is complete.
	 */
	private isIndexReady: boolean;

	constructor(app: App) {
		super();
		this.app = app;
		this.logstreamIndex = new Map<string, LogstreamMetadata>();
		this.cacheManager = new CacheManager();
		this.isIndexReady = false;
	}

	/**
	 * Initialize the manager by building the index and wiring up event listeners.
	 * Must be called before using any other manager methods.
	 *
	 * @throws Error if initialization fails
	 */
	async initialize(): Promise<void> {
		try {
			// Build initial index of all logstream files
			await this.buildIndex();

			// Wire up event listeners for vault changes
			// Using registerEvent ensures automatic cleanup on unload
			this.registerEvent(
				this.app.vault.on('modify', (file) => {
					if (file instanceof TFile) {
						this.handleFileChanged(file);
					}
				})
			);

			this.registerEvent(
				this.app.vault.on('delete', (file) => {
					if (file instanceof TFile) {
						this.handleFileDeleted(file);
					}
				})
			);

			this.registerEvent(
				this.app.vault.on('rename', (file, oldPath) => {
					if (file instanceof TFile) {
						this.handleFileRenamed(file, oldPath);
					}
				})
			);

			// Listen for metadata changes (frontmatter updates)
			this.registerEvent(
				this.app.metadataCache.on('changed', (file) => {
					this.handleFileChanged(file);
				})
			);

			this.isIndexReady = true;
		} catch (error) {
			console.error('LogStreamManager initialization failed:', error);
			throw error;
		}
	}

	/**
	 * Build the initial index of all logstream files in the vault.
	 * Scans all markdown files and indexes those with the 'logs' tag.
	 */
	private async buildIndex(): Promise<void> {
		console.log('[LogStream] Building index...');
		const files = this.app.vault.getMarkdownFiles();
		console.log('[LogStream] Total markdown files found:', files.length);

		let indexedCount = 0;
		for (const file of files) {
			console.log('[LogStream] Processing file:', file.path);
			const isLogstream = this.isLogstreamFile(file);
			if (isLogstream) {
				await this.indexFile(file);
				indexedCount++;
				console.log('[LogStream] Indexed file:', file.path);
			}
		}

		console.log('[LogStream] Index build complete. Total indexed files:', indexedCount);
		console.log('[LogStream] Index contents:', Array.from(this.logstreamIndex.keys()));
	}

	/**
	 * Index a single file if it's a logstream file.
	 * Updates the logstreamIndex with file metadata.
	 *
	 * @param file - The file to index
	 */
	private async indexFile(file: TFile): Promise<void> {
		if (this.isLogstreamFile(file)) {
			// Get cached entries to count them
			let entryCount = 0;
			try {
				const entries = await this.getLogsForFile(file);
				entryCount = entries.length;
			} catch (error) {
				console.error(`Failed to count entries for ${file.path}:`, error);
			}

			const metadata: LogstreamMetadata = {
				file: file,
				lastUpdated: file.stat.mtime,
				entryCount: entryCount
			};

			this.logstreamIndex.set(file.path, metadata);
		} else {
			// File is not a logstream file - remove from index if it was there
			this.logstreamIndex.delete(file.path);
		}
	}

	/**
	 * Check if a file is a logstream file by examining its frontmatter.
	 * A file is considered a logstream file if it has:
	 * - tag: logs (singular)
	 * - tags: [logs, ...] (array containing 'logs')
	 *
	 * @param file - The file to check
	 * @returns True if the file is a logstream file
	 */
	private isLogstreamFile(file: TFile): boolean {
		console.log('[LogStream] Checking if file is logstream:', file.path);
		const cache = this.app.metadataCache.getFileCache(file);
		console.log('[LogStream]   Cache exists:', !!cache);

		if (!cache || !cache.frontmatter) {
			console.log('[LogStream]   No cache or frontmatter, returning false');
			return false;
		}

		const frontmatter = cache.frontmatter;
		console.log('[LogStream]   Frontmatter:', JSON.stringify(frontmatter, null, 2));

		// Check for 'tags: logs' - can be string or array
		if (frontmatter.tags) {
			if (typeof frontmatter.tags === 'string' && frontmatter.tags === 'logs') {
				console.log('[LogStream]   ✓ Found via tags (string):', file.path);
				return true;
			}
			if (Array.isArray(frontmatter.tags) && frontmatter.tags.includes('logs')) {
				console.log('[LogStream]   ✓ Found via tags (array):', file.path);
				return true;
			}
		}

		// Check for 'tags' field (can be string or array)
		if (frontmatter.tags) {
			// Use parseFrontMatterTags to normalize tags
			const tags = parseFrontMatterTags(frontmatter);
			console.log('[LogStream]   Parsed tags:', tags);
			if (tags && tags.includes('logs')) {
				console.log('[LogStream]   ✓ Found via tags (array):', file.path);
				return true;
			}
		}

		console.log('[LogStream]   No match, returning false');
		return false;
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
	 * Get all log entries from all logstream files.
	 * Aggregates entries from all indexed files and sorts by timestamp.
	 *
	 * @returns Array of all log entries sorted by timestamp (newest first)
	 */
	async getAllLogs(): Promise<LogEntry[]> {
		if (!this.isIndexReady) {
			console.warn('LogStreamManager not initialized - returning empty array');
			return [];
		}

		const allEntries: LogEntry[] = [];

		// Iterate through all indexed logstream files
		for (const [filePath, metadata] of this.logstreamIndex.entries()) {
			try {
				const entries = await this.getLogsForFile(metadata.file);
				allEntries.push(...entries);
			} catch (error) {
				console.error(`Failed to get logs from ${filePath}:`, error);
				// Continue with other files even if one fails
			}
		}

		// Sort by timestamp descending (newest first)
		return allEntries.sort((a, b) => {
			const timeA = new Date(a.timestamp).getTime();
			const timeB = new Date(b.timestamp).getTime();
			return timeB - timeA;
		});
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

			// Update metadata in index
			if (this.isLogstreamFile(file)) {
				await this.indexFile(file);
			}
		} catch (error) {
			console.error(`Failed to add log entry to ${file.path}:`, error);
			throw error;
		}
	}

	/**
	 * Handle file modification events.
	 * Invalidates cache and re-indexes the file.
	 *
	 * @param file - The modified file
	 */
	private handleFileChanged(file: TFile): void {
		// Invalidate cache for the modified file
		this.cacheManager.invalidate(file.path);

		// Re-index the file (adds to index if it's now a logstream file,
		// removes if it's no longer a logstream file)
		this.indexFile(file).catch(error => {
			console.error(`Failed to re-index file ${file.path}:`, error);
		});
	}

	/**
	 * Handle file deletion events.
	 * Removes file from index and cache.
	 *
	 * @param file - The deleted file
	 */
	private handleFileDeleted(file: TFile): void {
		// Remove from index
		this.logstreamIndex.delete(file.path);

		// Clear from cache
		this.cacheManager.invalidate(file.path);
	}

	/**
	 * Handle file rename events.
	 * Removes old path from index and cache, then re-indexes with new path.
	 *
	 * @param file - The file with new path
	 * @param oldPath - The previous file path
	 */
	private handleFileRenamed(file: TFile, oldPath: string): void {
		// Remove old path from index and cache
		this.logstreamIndex.delete(oldPath);
		this.cacheManager.invalidate(oldPath);

		// Re-index with new path
		this.indexFile(file).catch(error => {
			console.error(`Failed to index renamed file ${file.path}:`, error);
		});
	}

	/**
	 * Cleanup on unload.
	 * Clears all caches and indexes.
	 * Event listeners are automatically cleaned up by Component.onunload().
	 */
	onunload(): void {
		// Clear caches
		this.cacheManager.clear();
		this.logstreamIndex.clear();
		this.isIndexReady = false;

		// Component.onunload() will handle event cleanup automatically
		super.onunload();
	}

	/**
	 * Get the number of indexed logstream files.
	 *
	 * @returns Number of logstream files in the index
	 */
	getLogstreamCount(): number {
		return this.logstreamIndex.size;
	}

	/**
	 * Get all logstream metadata entries.
	 *
	 * @returns Array of all logstream metadata
	 */
	getAllLogstreamMetadata(): LogstreamMetadata[] {
		return Array.from(this.logstreamIndex.values());
	}

	/**
	 * Get metadata for a specific file.
	 *
	 * @param file - The file to get metadata for
	 * @returns Logstream metadata or undefined if file is not indexed
	 */
	getFileMetadata(file: TFile): LogstreamMetadata | undefined {
		return this.logstreamIndex.get(file.path);
	}
}
