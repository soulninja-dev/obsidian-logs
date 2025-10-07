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
				"Format string for displaying timestamps. Uses date-fns format tokens. Common formats: 'PPpp' (Oct 8, 2024, 2:30:00 PM), 'yyyy-MM-dd HH:mm' (2024-10-08 14:30), 'MM/dd/yyyy h:mm a' (10/08/2024 2:30 PM)"
			)
			.addText((text) =>
				text
					.setPlaceholder("PPpp")
					.setValue(this.plugin.settings.dateFormat)
					.onChange(async (value) => {
						this.plugin.settings.dateFormat = value || "PPpp";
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

		// Quick-Add Placeholder Setting
		new Setting(containerEl)
			.setName("Quick-add placeholder")
			.setDesc(
				"Placeholder text shown in the quick-add input field when it's empty"
			)
			.addText((text) =>
				text
					.setPlaceholder("Add log entry...")
					.setValue(this.plugin.settings.quickAddPlaceholder)
					.onChange(async (value) => {
						this.plugin.settings.quickAddPlaceholder =
							value || "Add log entry...";
						await this.plugin.saveSettings();
					})
			);

		// Dashboard Position Setting
		new Setting(containerEl)
			.setName("Dashboard position")
			.setDesc(
				"Preferred sidebar position for the LogStream dashboard view"
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("left", "Left sidebar")
					.addOption("right", "Right sidebar")
					.setValue(this.plugin.settings.dashboardPosition)
					.onChange(async (value) => {
						this.plugin.settings.dashboardPosition = value as 'left' | 'right';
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
			text: "LogStream enables structured, reverse-chronological logging within your notes. Use the <logs></logs> tag in your notes to create log widgets, or open the dashboard to view all logs across your vault.",
		});

		aboutDiv.createEl("p", {
			text: "For more information and documentation, visit the plugin's GitHub repository.",
		});
	}
}
