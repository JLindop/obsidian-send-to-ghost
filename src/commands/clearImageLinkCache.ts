import { App, Modal, Notice, Setting } from "obsidian"

// TODO: Confirmation Prompt
export default function clearImageLinkCache(app: App) {
	new CacheClearConfirmation(app).open()
}

class CacheClearConfirmation extends Modal {
	constructor(app: App) {
		super(app)
		this.setTitle("Are you sure?")
		const content = createFragment(fragment => {
			fragment.appendText("This will erase Send to Ghost's knowledge about which images it has uploaded to Ghost. ")
			fragment.createEl("b", { text: "All" })
			fragment.appendText(" images sent to Ghost in the future will be uploaded, even if they have been uploaded before. ")
			fragment.createEl("b", { text: "Make sure you know what you're doing!" })
		})
		this.setContent(content)

		new Setting(this.contentEl)
			.addButton(button => {
				button
					.setButtonText("Cancel")
					.onClick(_ => { this.close() })
			})
			.addButton(button => {
				button
					.setDestructive()
					.setButtonText("Clear cache")
					.onClick(_ => {
						this.close()
						app.saveLocalStorage("sendToGhostImages", null)
						new Notice("Send to Ghost image cache cleared")
					})
			})
	}
}
