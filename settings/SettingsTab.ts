import { App, PluginSettingTab, Setting } from "obsidian";
import type LogStreamPlugin from "../main";

/**
 * Settings tab for the LogStream plugin.
 *
 * Provides a user interface for configuring plugin settings including:
 * - Date format customization
 * - Default sort order preference
 * - Quick-add input placeholder text
 * - Dashboard position preference
 * - Maximum entries per file limit
 */
export class LogStreamSettingsTab extends PluginSettingTab {
	plugin: LogStreamPlugin;

	constructor(app: App, plugin: LogStreamPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	/**
	 * Display the settings tab UI.
	 * Creates all setting controls and handles user input.
	 */
	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		// Header
		containerEl.createEl("h2", { text: "LogStream Settings" });

		// Date Format Setting
		new Setting(containerEl)
			.setName("Date format")
			.setDesc(
				"Format string for displaying timestamps. Use Luxon formatting style."
			)
			.addText((text) =>
				text
					.setPlaceholder("ff")
					.setValue(this.plugin.settings.dateFormat)
					.onChange(async (value) => {
						this.plugin.settings.dateFormat = value || "ff";
						await this.plugin.saveSettings();
					})
			);

		// Default Sort Order Setting
		new Setting(containerEl)
			.setName("Default sort order")
			.setDesc(
				"Default sort order for log entries when displaying them in widgets and dashboard"
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("desc", "Newest first (descending)")
					.addOption("asc", "Oldest first (ascending)")
					.setValue(this.plugin.settings.defaultSortOrder)
					.onChange(async (value) => {
						this.plugin.settings.defaultSortOrder = value as 'asc' | 'desc';
						await this.plugin.saveSettings();
					})
			);

		// Max Entries Per File Setting
		new Setting(containerEl)
			.setName("Max entries per file")
			.setDesc(
				"Maximum number of log entries allowed per file. This prevents performance issues from files with excessive log entries. When this limit is reached, older entries may need to be archived or removed."
			)
			.addText((text) =>
				text
					.setPlaceholder("1000")
					.setValue(String(this.plugin.settings.maxEntriesPerFile))
					.onChange(async (value) => {
						const numValue = parseInt(value, 10);
						if (!isNaN(numValue) && numValue > 0) {
							this.plugin.settings.maxEntriesPerFile = numValue;
							await this.plugin.saveSettings();
						}
					})
			);

		// Additional Information Section
		containerEl.createEl("h3", { text: "About" });

		const aboutDiv = containerEl.createDiv();
		aboutDiv.createEl("p", {
			text: "LogStream enables structured, reverse-chronological logging within your notes. Use the ```logs code blocks in your notes to create log widgets.",
		});

		aboutDiv.createEl("p", {
			text: "For more information and documentation, visit the plugin's GitHub repository.",
		});
	}
}
