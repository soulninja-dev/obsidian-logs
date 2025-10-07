import { Plugin } from "obsidian";
import { LogStreamSettings, DEFAULT_SETTINGS } from "./models/Settings";
import { LogStreamSettingsTab } from "./settings/SettingsTab";
import { LogStreamManager } from "./managers/LogStreamManager";
import { ReadingViewProcessor } from "./processors/ReadingViewProcessor";
import { createLivePreviewExtension } from "./processors/LivePreviewExtension";

export default class LogStreamPlugin extends Plugin {
	settings: LogStreamSettings;
	logManager: LogStreamManager;

	async onload() {
		await this.loadSettings();

		// Initialize the LogStreamManager
		this.logManager = new LogStreamManager(this.app);
		this.addChild(this.logManager);
		await this.logManager.initialize();

		// Register the Reading View processor for ```logs blocks and <logs> tags
		const readingViewProcessor = new ReadingViewProcessor(this);
		readingViewProcessor.register();

		// Register the Live Preview extension for ```logs blocks in editor
		this.registerEditorExtension(createLivePreviewExtension(this));

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new LogStreamSettingsTab(this.app, this));
	}

	onunload() {}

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
