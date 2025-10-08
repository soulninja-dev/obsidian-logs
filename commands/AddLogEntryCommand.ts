import { App, Modal, Notice, TFile } from "obsidian";
import { LogEntry } from "../models/LogEntry";
import LogStreamPlugin from "../main";

export async function executeAddLogEntry(plugin: LogStreamPlugin) {
	const activeFile = plugin.app.workspace.getActiveFile();

	if (!activeFile) {
		new Notice('No active file. Please open a file first.');
		return;
	}

	if (!(activeFile instanceof TFile)) {
		new Notice('Active file is not a markdown file.');
		return;
	}

	// Create a modal to prompt for log message
	const modal = new LogEntryModal(plugin.app, async (message: string) => {
		try {
			const entry: LogEntry = {
				timestamp: new Date().toISOString(),
				message
			};

			await plugin.logService.addLogEntry(activeFile, entry);
			new Notice('Log entry added successfully');
		} catch (error) {
			console.error('Failed to add log entry:', error);
			new Notice('Failed to add log entry');
		}
	});

	modal.open();
}

// Modal for prompting user to enter log message
class LogEntryModal extends Modal {
	private message: string;
	private onSubmit: (message: string) => void;

	constructor(app: App, onSubmit: (message: string) => void) {
		super(app);
		this.onSubmit = onSubmit;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Add Log Entry' });

		const inputContainer = contentEl.createDiv();
		const input = inputContainer.createEl('textarea', {
			attr: {
				placeholder: 'Enter log message...',
				rows: '5',
				style: 'width: 100%; resize: vertical;'
			}
		});

		input.addEventListener('input', (e) => {
			this.message = (e.target as HTMLTextAreaElement).value;
		});

		const buttonContainer = contentEl.createDiv({
			attr: { style: 'margin-top: 1em; display: flex; gap: 0.5em; justify-content: flex-end;' }
		});

		const cancelButton = buttonContainer.createEl('button', { text: 'Cancel' });
		cancelButton.addEventListener('click', () => this.close());

		const submitButton = buttonContainer.createEl('button', {
			text: 'Add Entry',
			cls: 'mod-cta'
		});
		submitButton.addEventListener('click', () => {
			const trimmedMessage = this.message.trim();
			if (trimmedMessage) {
				this.onSubmit(trimmedMessage);
				this.close();
			} else {
				new Notice('Please enter a log message');
			}
		});

		// Focus the textarea
		input.focus();
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
