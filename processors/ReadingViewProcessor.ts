import { MarkdownPostProcessorContext, TFile } from 'obsidian';
import LogStreamPlugin from '../main';
import { InlineLogWidget } from '../ui/InlineLogWidget';

/**
 * ReadingViewProcessor - Processes log blocks in Reading View
 *
 * This processor is responsible for:
 * - Registering markdown processors for ```logs code blocks
 * - Registering markdown post-processors for <logs></logs> HTML tags
 * - Creating and mounting InlineLogWidget components
 * - Managing component lifecycle through the context
 *
 * **Architecture:**
 * - Uses Plugin.registerMarkdownCodeBlockProcessor for ```logs blocks
 * - Uses Plugin.registerMarkdownPostProcessor for <logs> HTML tags
 * - Delegates rendering to InlineLogWidget
 * - Ensures proper cleanup via MarkdownPostProcessorContext.addChild()
 *
 * **Usage:**
 * ```typescript
 * const processor = new ReadingViewProcessor(plugin);
 * processor.register();
 * ```
 *
 * **Supported Syntax:**
 * 1. Code block syntax:
 *    ````
 *    ```logs
 *    ```
 *    ````
 *
 * 2. HTML tag syntax:
 *    ```html
 *    <logs></logs>
 *    ```
 */
export class ReadingViewProcessor {
	constructor(private plugin: LogStreamPlugin) {}

	/**
	 * Register all markdown processors.
	 * Call this once during plugin initialization.
	 */
	register(): void {
		// Register processor for ```logs code blocks
		this.plugin.registerMarkdownCodeBlockProcessor(
			'logs',
			this.processLogsBlock.bind(this)
		);

		// Register processor for <logs></logs> HTML tags
		this.plugin.registerMarkdownPostProcessor(
			this.processLogsHtmlTag.bind(this)
		);
	}

	/**
	 * Process a ```logs code block.
	 * Creates an InlineLogWidget and adds it to the context for lifecycle management.
	 *
	 * @param source - The content inside the code block (unused for logs blocks)
	 * @param el - The HTML element to render into
	 * @param ctx - The markdown post-processor context
	 */
	private processLogsBlock(
		source: string,
		el: HTMLElement,
		ctx: MarkdownPostProcessorContext
	): void {
		this.createWidget(el, ctx);
	}

	/**
	 * Process <logs></logs> HTML tags.
	 * Searches for all <logs> elements and converts them to widgets.
	 *
	 * @param element - The root element to search within
	 * @param context - The markdown post-processor context
	 */
	private processLogsHtmlTag(
		element: HTMLElement,
		context: MarkdownPostProcessorContext
	): void {
		// Find all <logs> elements
		const logsElements = element.querySelectorAll('logs');

		for (const logsEl of Array.from(logsElements)) {
			if (logsEl instanceof HTMLElement) {
				this.createWidget(logsEl, context);
			}
		}
	}

	/**
	 * Create and mount an InlineLogWidget.
	 * Handles file resolution and widget lifecycle.
	 *
	 * @param el - The HTML element to render into
	 * @param ctx - The markdown post-processor context
	 */
	private createWidget(
		el: HTMLElement,
		ctx: MarkdownPostProcessorContext
	): void {
		// Get the file from the source path
		const file = this.plugin.app.vault.getAbstractFileByPath(ctx.sourcePath);

		// Verify it's a valid file
		if (!(file instanceof TFile)) {
			el.createEl('div', {
				text: 'Error: Could not find file for log widget',
				cls: 'logstream-error'
			});
			return;
		}

		// Create the widget with the LogStreamManager
		const widget = new InlineLogWidget(
			el,
			file,
			this.plugin.logManager,
			this.plugin.settings
		);

		// Register the widget with the context for automatic lifecycle management
		// This ensures the widget is properly cleaned up when the view is unloaded
		ctx.addChild(widget);
	}
}
