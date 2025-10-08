import { Notice, TFile } from "obsidian";
import LogStreamPlugin from "../main";

export async function executeAddLogStream(plugin: LogStreamPlugin) {
	const activeFile = plugin.app.workspace.getActiveFile();

	if (!activeFile) {
		new Notice('No active file. Please open a file first.');
		return;
	}

	if (!(activeFile instanceof TFile)) {
		new Notice('Active file is not a markdown file.');
		return;
	}

	try {
		// Use vault.process for atomic file modification
		await plugin.app.vault.process(activeFile, (content) => {
			// Add the log stream code block to the end of the file
			const logStreamBlock = '\n```logs\n[]\n```\n';
			return content + logStreamBlock;
		});

		new Notice('Log stream added successfully');
	} catch (error) {
		console.error('Failed to add log stream:', error);
		new Notice('Failed to add log stream');
	}
}
