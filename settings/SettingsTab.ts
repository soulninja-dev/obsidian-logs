import { App, PluginSettingTab, Setting } from "obsidian";
import type LogStreamPlugin from "../main";

/**
 * Settings tab for the LogStream plugin.
 *
 * Provides a user interface for configuring plugin settings including:
 * - Date format customization
 * - Default sort order preference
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

		// Additional Information Section
		containerEl.createEl("h3", { text: "About" });

		const aboutDiv = containerEl.createDiv();
		aboutDiv.createEl("p", {
			text: "LogStream enables structured, chronological logging within your notes. Use the Create LogStream command to create one in your note.",
		});

		aboutDiv.createEl("p", {
			text: "For more information and documentation, visit the plugin's GitHub repository.",
		});
	}
}
