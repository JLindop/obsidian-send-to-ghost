import { App, ButtonComponent, MarkdownView, Modal, MomentFormatComponent, Notice, Setting } from "obsidian"
import { SendToGhostError } from "src/errors"
import { Post, PostStatus } from "src/ghost/Post"
import { Site } from "src/ghost/Site"
import { SendToGhostNote } from "src/obsidian/SendToGhostNote"
import { Settings } from "src/obsidian/settings"
import { dateToLocalTime, localTimeToDate } from "src/local-date-time-processing"
import { errorNotice } from "src/obsidian/errorNotice"

export async function schedulePost(app: App, settings: Settings, view: MarkdownView) {
	try {
		const note = new SendToGhostNote(view, app.fileManager, app)
		const address = settings.url
		const token = app.secretStorage.getSecret(settings.adminTokenSecret ?? "")
		if (!address) { throw new Error(SendToGhostError.emptyUrl) }
		if (!token) { throw new Error(SendToGhostError.emptyAdminToken) }
		const site = new Site(address, token)
		const post = await Post.create(note, settings, site)
		new ScheduleModal(app, {post: post, note: note, site: site, settings: settings}).open()
	} catch(error) {
		errorNotice(error)
	}
}

export class ScheduleModal extends Modal {
	sendButton?: ButtonComponent
	publishTime?: MomentFormatComponent
	constructor(app: App, options: {post: Post, note: SendToGhostNote, site: Site, settings: Settings}) {
		super(app)
		const { post, note, settings, site } = options
		this.setTitle("Publish or schedule post")


		let publishTime = new Setting(this.contentEl)
			.setName("Publish time")
			.setDesc("In your local timezone. Set to a future date to schedule your post.")
			.addExtraButton((button) => {
				button
					.setIcon("rotate-cw")
					.setTooltip("Set to now")
					.onClick(() => {
						const now = new Date()
						this.publishTime?.setValue(dateToLocalTime(now))
					})
			})
			.addMomentFormat((moment) => {
				const now = new Date()
				if (!post.publishAt) {
					post.publishAt = now
				}
				if (post.publishAt > now) {
					post.status = PostStatus.scheduled
				} else {
					post.status = PostStatus.published
				}

				moment
					.setValue(dateToLocalTime(post.publishAt))
					.onChange(value => {
						post.publishAt = localTimeToDate(value)
						const now = new Date()
						if (post.publishAt > now) {
							this.sendButton?.setButtonText("Schedule")
							post.status = PostStatus.scheduled
						} else {
							this.sendButton?.setButtonText("Publish")
							post.status = PostStatus.published
						}
						if (!this.scheduleOK(post.publishAt)) {
							this.sendButton?.setDisabled(true)
							publishTime.setErrorMessage("Publish time must be in the past or at least two minutes in the future")
						} else {
							this.sendButton?.setDisabled(false)
							publishTime.setErrorMessage(null)
						}
					})
					.inputEl.type = "datetime-local"
			})
		new Setting(this.contentEl)
			.setName("Newsletter")
			.setDesc("Change the default with the \"Default email newsletter\" setting")
			.addDropdown(async dropdown => {
				const newsletters = await site.newsletters()
				post.newsletterSlug = settings.defaultNewsletter
				dropdown
					.addOption("none", "None")
					.onChange(value => {
						if (value === "none") {
							post.newsletterSlug = undefined
						} else { post.newsletterSlug = value }
					})
				for (let newsletter of newsletters) {
					dropdown.addOption(newsletter.slug, newsletter.name)
				}
				dropdown.setValue(settings.defaultNewsletter)
			})
		new Setting(this.contentEl)
			.setName("Email only")
			.setDesc("Change the default with the \"Email only by default\" setting")
				.addToggle(toggle => {
					toggle
						.setValue(post.emailOnly)
						.onChange(value => post.emailOnly = value)
				})
		new Setting(this.contentEl)
			.addButton(button => {
				button
					.setButtonText("Cancel")
					.onClick(_=> this.close())
			})
			.addButton(button => {
				this.sendButton = button
				button
					.setCta()
					.onClick(async _ => {
						if (!this.scheduleOK(post.publishAt)) {
							return
						}
						try {
							this.close()
							await site.createOrUpdatePost(post, settings.overwriteProtection, settings.updateNoteWithPostProperties, note)
							new Notice(`Your note was successfully ${post.status}`)
						} catch(error) {
							errorNotice(error)
						}
					})
					.setDisabled(!this.scheduleOK(post.publishAt))
					if (post.status == PostStatus.scheduled) {
						button.setButtonText("Schedule")
					} else {
						button.setButtonText("Publish")
					}
			})
	}

	scheduleOK(date?: Date): boolean {
		if (!date) { return true }
		date.setSeconds(0, 0)
		const now = new Date()
		now.setSeconds(0, 0)
		const inTwoMinutes = new Date(now.getTime() + 120000)
		if (date <= now || date > inTwoMinutes) {
			return true
		} else {
			return false
		}
	}
}
