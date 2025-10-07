import { Plugin } from "obsidian";
import { LogStreamSettings, DEFAULT_SETTINGS } from "./models/Settings";
import { LogStreamSettingsTab } from "./settings/SettingsTab";
import { LogStreamManager } from "./managers/LogStreamManager";
import { ReadingViewProcessor } from "./processors/ReadingViewProcessor";
import { createLivePreviewExtension } from "./processors/LivePreviewExtension";
import { VIEW_TYPE_LOGSTREAM, LogStreamDashboard } from "./views/LogStreamDashboard";
import { executeAddLogEntry } from "./commands/AddLogEntryCommand";

export default class LogStreamPlugin extends Plugin {
	settings: LogStreamSettings;
	logManager: LogStreamManager;

	async onload() {
		await this.loadSettings();

		// Defer heavy initialization until workspace is ready
		this.app.workspace.onLayoutReady(async () => {
			// Initialize the LogStreamManager
			this.logManager = new LogStreamManager(this.app);
			this.addChild(this.logManager);
			await this.logManager.initialize();

			// Register the Reading View processor for ```logs blocks and <logs> tags
			const readingViewProcessor = new ReadingViewProcessor(this);
			readingViewProcessor.register();

			// Register the Live Preview extension for ```logs blocks in editor
			this.registerEditorExtension(createLivePreviewExtension(this));

			// Register the LogStream Dashboard view
			this.registerView(
				VIEW_TYPE_LOGSTREAM,
				(leaf) => new LogStreamDashboard(leaf, this.logManager, this.settings)
			);

			// Add ribbon icon for dashboard
			this.addRibbonIcon('list-ordered', 'Open Log Stream Dashboard', () => {
				this.activateDashboard();
			});

			// Add command to open dashboard
			this.addCommand({
				id: 'open-logstream-dashboard',
				name: 'Open Log Stream Dashboard',
				callback: () => this.activateDashboard()
			});

			// Add command to add log entry to current file
			this.addCommand({
				id: 'add-log-entry',
				name: 'Add log entry to current file',
				callback: () => executeAddLogEntry(this)
			});
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new LogStreamSettingsTab(this.app, this));
	}

	onunload() {
		// LogStreamManager cleanup is handled automatically via this.addChild()
		// No additional cleanup needed at this time
	}

	async activateDashboard() {
		const { workspace } = this.app;

		let leaf = workspace.getLeavesOfType(VIEW_TYPE_LOGSTREAM)[0];

		if (!leaf) {
			const newLeaf = workspace.getRightLeaf(false);
			if (newLeaf) {
				leaf = newLeaf;
				await leaf.setViewState({
					type: VIEW_TYPE_LOGSTREAM,
					active: true
				});
			}
		}

		if (leaf) {
			workspace.revealLeaf(leaf);
		}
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
