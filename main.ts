import { Plugin } from "obsidian";
import { LogStreamSettings, DEFAULT_SETTINGS } from "./models/Settings";
import { LogStreamSettingsTab } from "./settings/SettingsTab";
import { LogService } from "./data/LogService";
import { ReadingViewProcessor } from "./processors/ReadingViewProcessor";
import { createLivePreviewExtension } from "./processors/LivePreviewExtension";
import { executeAddLogEntry } from "./commands/AddLogEntryCommand";
import { executeAddLogStream } from "./commands/AddLogStreamCommand";

export default class LogStreamPlugin extends Plugin {
	settings: LogStreamSettings;
	logService: LogService;

	async onload() {
		await this.loadSettings();

		// Initialize the LogService
		this.logService = new LogService(this.app);

		// Register the Reading View processor for ```logs blocks
		const readingViewProcessor = new ReadingViewProcessor(this);
		readingViewProcessor.register();

		// Register the Live Preview extension for ```logs blocks in editor
		this.registerEditorExtension(createLivePreviewExtension(this));

		// Add command to add log entry to current file
		this.addCommand({
			id: 'add-log-entry',
			name: 'Add log entry to current file',
			callback: () => executeAddLogEntry(this)
		});

		// Add command to add log stream to current file
		this.addCommand({
			id: 'add-log-stream',
			name: 'Create a LogStream in the Current file',
			callback: () => executeAddLogStream(this)
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new LogStreamSettingsTab(this.app, this));
	}

	onunload() {
		this.logService.clear();
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			await this.loadData()
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
