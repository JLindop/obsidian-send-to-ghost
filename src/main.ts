import { MarkdownView, Plugin } from 'obsidian';
import { Settings, DEFAULT_SETTINGS, SendToGhostSettingTab, RibbonAction } from "src/obsidian/settings"
import publishPost from './commands/publishPost';
import clearImageLinkCache from './commands/clearImageLinkCache';
import overrideLastModified from './commands/overrideLastModified';
import { schedulePost } from './commands/schedulePost';
import { errorNotice } from './obsidian/errorNotice';
import { SendToGhostError } from './errors';

export default class SendToGhost extends Plugin {
	settings: Settings
	async onload() {
		await this.loadSettings()
		this.addSettingTab(new SendToGhostSettingTab(this.app, this))
		this.addCommand({
			id: "send-current-note",
			name: "Send the current note to Ghost",
			callback: async () => {
				const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)
				if (!activeFile) { errorNotice(new Error(SendToGhostError.emptyMarkdownView)); return }
				await publishPost(this.app, this.settings, activeFile)
			}
		})
		this.addCommand({
			id: "clear-image-cache",
			name: "Clear uploaded image cache",
			callback: () => {
				clearImageLinkCache(this.app)
			}
		})
		this.addCommand({
			id: "override-last-updated",
			name: "Reset \"last updated\" property",
			callback: async () => {
				const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)
				if (activeFile?.file) {
					await overrideLastModified(this.app, activeFile)
				}
			}
		})
		this.addCommand({
			id: "publish-or-schedule",
			name: "Publish or schedule note",
			callback: async () => {
				const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)
				if (!activeFile) { errorNotice(new Error(SendToGhostError.emptyMarkdownView)); return }
				await schedulePost(this.app, this.settings, activeFile)
			}
		})

		this.addRibbonIcon("ghost", "Send to Ghost", async () => {
			const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)
			if (activeFile?.file) {
				switch (this.settings.ribbonAction) {
					case RibbonAction.directSend:
						await publishPost(this.app, this.settings, activeFile)
						break
					case RibbonAction.publishDialogue:
						await schedulePost(this.app, this.settings, activeFile)
						break
				}
			} else {
				errorNotice(new Error(SendToGhostError.emptyMarkdownView))
			}
		})
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, (await this.loadData() as Settings));
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
