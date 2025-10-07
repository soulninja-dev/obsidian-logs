import { TFile } from 'obsidian';
import { LogEntry } from '../models/LogEntry';

/**
 * Represents a cache entry with metadata for staleness checking.
 */
interface CacheEntry {
	/**
	 * The cached log entries for a file.
	 */
	data: LogEntry[];

	/**
	 * Timestamp when this entry was cached (milliseconds since epoch).
	 */
	timestamp: number;

	/**
	 * File modification time (mtime) when the data was cached.
	 * Used to detect if the source file has changed.
	 */
	mtime: number;
}

/**
 * Manages caching of parsed log entries with staleness checking.
 *
 * The CacheManager stores parsed log entries to avoid redundant file parsing.
 * It uses file modification times (mtime) to detect when cached data becomes stale.
 *
 * **Usage:**
 * ```typescript
 * const cache = new CacheManager();
 *
 * // Store entries in cache
 * cache.set(file, logEntries);
 *
 * // Retrieve entries (returns null if stale or missing)
 * const entries = cache.get(file);
 *
 * // Invalidate specific file
 * cache.invalidate(file.path);
 *
 * // Clear all cache
 * cache.clear();
 * ```
 */
export class CacheManager {
	/**
	 * Internal cache storage mapping file paths to cache entries.
	 * Key: file path (string)
	 * Value: CacheEntry containing data, timestamp, and mtime
	 */
	private cache: Map<string, CacheEntry>;

	constructor() {
		this.cache = new Map<string, CacheEntry>();
	}

	/**
	 * Retrieve cached log entries for a file.
	 *
	 * Performs staleness checking by comparing the cached mtime with the current file mtime.
	 * If the file has been modified since caching, the cached data is considered stale
	 * and null is returned.
	 *
	 * @param file - The file to retrieve cached entries for
	 * @returns The cached log entries if fresh, null if stale or not cached
	 *
	 * @example
	 * ```typescript
	 * const entries = cache.get(file);
	 * if (entries === null) {
	 *   // Cache miss or stale - need to re-parse
	 *   const freshEntries = await parseFile(file);
	 *   cache.set(file, freshEntries);
	 * }
	 * ```
	 */
	get(file: TFile): LogEntry[] | null {
		const entry = this.cache.get(file.path);

		if (!entry) {
			// Cache miss
			return null;
		}

		// Check staleness: if file's current mtime is different from cached mtime,
		// the file has been modified and cache is stale
		if (entry.mtime !== file.stat.mtime) {
			// File has been modified - cache is stale
			this.cache.delete(file.path);
			return null;
		}

		// Cache hit - data is fresh
		return entry.data;
	}

	/**
	 * Store log entries in the cache for a file.
	 *
	 * Creates a cache entry with the current timestamp and file modification time.
	 * If an entry already exists for the file, it will be replaced.
	 *
	 * @param file - The file to cache entries for
	 * @param entries - The log entries to cache
	 *
	 * @example
	 * ```typescript
	 * const entries = await parseFile(file);
	 * cache.set(file, entries);
	 * ```
	 */
	set(file: TFile, entries: LogEntry[]): void {
		const cacheEntry: CacheEntry = {
			data: entries,
			timestamp: Date.now(),
			mtime: file.stat.mtime,
		};

		this.cache.set(file.path, cacheEntry);
	}

	/**
	 * Invalidate (remove) the cache entry for a specific file.
	 *
	 * This should be called when:
	 * - A file is modified externally
	 * - A file is deleted
	 * - You want to force a re-parse of the file
	 *
	 * @param filePath - The path of the file to invalidate
	 *
	 * @example
	 * ```typescript
	 * // When a file is modified
	 * this.registerEvent(
	 *   this.app.vault.on('modify', (file) => {
	 *     cache.invalidate(file.path);
	 *   })
	 * );
	 * ```
	 */
	invalidate(filePath: string): void {
		this.cache.delete(filePath);
	}

	/**
	 * Clear the entire cache.
	 *
	 * Removes all cached entries. This should be called when:
	 * - The plugin is unloading
	 * - You want to force a complete cache refresh
	 * - Memory pressure requires clearing cached data
	 *
	 * @example
	 * ```typescript
	 * // During plugin unload
	 * onunload() {
	 *   this.cache.clear();
	 * }
	 * ```
	 */
	clear(): void {
		this.cache.clear();
	}

	/**
	 * Get the number of cached entries.
	 *
	 * @returns The number of files currently cached
	 */
	size(): number {
		return this.cache.size;
	}

	/**
	 * Check if a file is cached (without staleness checking).
	 *
	 * @param filePath - The path of the file to check
	 * @returns True if the file has a cache entry, false otherwise
	 */
	has(filePath: string): boolean {
		return this.cache.has(filePath);
	}
}
