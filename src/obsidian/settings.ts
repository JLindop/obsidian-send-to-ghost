import { App, PluginSettingTab, SecretComponent, Setting } from "obsidian";
import { PostStatus } from "src/ghost/Post";
import { Site } from "src/ghost/Site";
import SendToGhost from "src/main";


export enum InferTitleFrom {
	noteName = "name",
	firstHeading = "heading",
	none = "none"
}

export enum PostContentFormat {
	direct = "direct",
	markdown = "markdown",
	html = "html"
}

export enum RibbonAction {
	directSend = "direct-send",
	publishDialogue = "publish-dialogue"
}

export interface Settings {
	url?: string
	adminTokenSecret?: string,
	ribbonAction: RibbonAction
	defaultAuthorEmail?: string
	defaultPostStatus: PostStatus
	postUploadFormat: PostContentFormat
	defaultNewsletter: string
	defaultEmailOnly: boolean
	inferTitleFrom: InferTitleFrom
	inferFeaturedImageFromTopImage: boolean
	uploadLocalImages: boolean
	stripComments: boolean
	stripWikilinks: boolean
	updateNoteWithPostProperties: boolean
	overwriteProtection: boolean
}

export const DEFAULT_SETTINGS: Partial<Settings> = {
	ribbonAction: RibbonAction.publishDialogue,
	defaultPostStatus: PostStatus.draft,
	postUploadFormat: PostContentFormat.direct,
	defaultNewsletter: "none",
	defaultEmailOnly: false,
	inferTitleFrom: InferTitleFrom.firstHeading,
	inferFeaturedImageFromTopImage: true,
	uploadLocalImages: true,
	stripComments: true,
	stripWikilinks: true,
	updateNoteWithPostProperties: true,
	overwriteProtection: true
}

export class SendToGhostSettingTab extends PluginSettingTab {
	plugin: SendToGhost

	constructor(app: App, plugin: SendToGhost) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		let { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName("Site address")
			.setDesc("The web address of your site, or <yoursite>.ghost.io if using Ghost Pro. Make sure to include \"https://\" at the beginning.")
			.addText((text) =>
				text
					.setPlaceholder("https://example.com or https://example.ghost.io")
					.setValue(this.plugin.settings.url ?? "")
					.onChange(async (value) => {
						if (value.endsWith("/")) {
							value = value.slice(0, -1) // Remove trailing slash if there is one
						}
						this.plugin.settings.url = value;
						await this.plugin.saveSettings();
					  })
			)

		new Setting(containerEl)
		.setName("Access token")
		.setDesc("Your staff access token (recommended) or admin API key.")
		.addComponent(element => new SecretComponent(this.app, element)
			.setValue(this.plugin.settings.adminTokenSecret ?? "")
			.onChange(async (value) => {
				this.plugin.settings.adminTokenSecret = value ?? undefined
				await this.plugin.saveSettings()
			}
		))

		new Setting(containerEl)
			.setName("Ribbon action")
			.setDesc("The command tied to the ghost icon in the ribbon on the left of Obsidian. \"Open publish/schedule dialogue\" opens a dialogue box to help you publish or schedule your note as a post. \"Send directly\" sends the note directly to Ghost with your default settings, similarly to Send to Ghost v1")
			.addDropdown((dropdown) => {
				dropdown
					.addOption(RibbonAction.publishDialogue, "Open publish/schedule dialogue")
					.addOption(RibbonAction.directSend, "Send directly")
					.setValue(this.plugin.settings.ribbonAction)
					.onChange(async (value) => {
						this.plugin.settings.ribbonAction = value as RibbonAction
						await this.plugin.saveSettings()
					})

			})

		new Setting(containerEl)
		.setName("Default post status")
		.setDesc("The default status of your post when it is sent directly to Ghost.")
		.addDropdown((dropdown) => {
			dropdown
				.addOption(PostStatus.draft, "Draft")
				.addOption(PostStatus.published, "Published")
				.addOption(PostStatus.scheduled, "Scheduled")
				.setValue(this.plugin.settings.defaultPostStatus)
				.onChange(async (value) => {
					this.plugin.settings.defaultPostStatus = value as PostStatus
					await this.plugin.saveSettings()
				  })

		})
		new Setting(containerEl)
		.setName("Post upload format")
		.setDesc("How notes will be formatted before being posted to Ghost. \"HTML\" sends the HTML of the note directly and relies on Ghost to parse it. \"Markdown card\" places the note\"s Markdown in a Markdown card before sending it. \"HTML card\" places the note\"s HTML in an HTML card before sending it.")
		.addDropdown((dropdown) => {
			dropdown
				.addOption(PostContentFormat.direct, "HTML")
				.addOption(PostContentFormat.markdown, "Markdown card")
				.addOption(PostContentFormat.html, "HTML card")
				.setValue(this.plugin.settings.postUploadFormat)
				.onChange(async (value) => {
					this.plugin.settings.postUploadFormat = value as PostContentFormat
					await this.plugin.saveSettings()
				  })

		})
		new Setting(containerEl)
		.setName("Strip comments from Markdown")
		.setDesc(createFragment(fragment => {
			fragment.appendText("Remove ")
			fragment.createEl("a", {
				href: "https://obsidian.md/help/syntax#Comments",
				text: "comments"
			})
			fragment.appendText(" from your note before it is sent to Ghost if the \"Post upload format\" is set to \"Markdown\". Other upload formats always have comments stripped.")
		}))
		.addToggle((toggle) => {
			toggle
				.setValue(this.plugin.settings.stripComments)
				.onChange(async (value) => {
					this.plugin.settings.stripComments = value
					await this.plugin.saveSettings()
				})
		})
		new Setting(containerEl)
		.setName("Infer post title from...")
		.setDesc("Set the Ghost post's title based on either the note name or the first header if \"ghost-post-title\" is not set in the note properties. \"None\" will fail if \"ghost-post-title\" is not set.")
		.addDropdown((dropdown) => {
			dropdown
				.addOption(InferTitleFrom.noteName, "Note name")
				.addOption(InferTitleFrom.firstHeading, "Top heading")
				.addOption(InferTitleFrom.none, "None")
				.setValue(this.plugin.settings.inferTitleFrom)
				.onChange(async (value) => {
					this.plugin.settings.inferTitleFrom = value as InferTitleFrom
					await this.plugin.saveSettings()
				  })

		})
		new Setting(containerEl)
		.setName("Infer featured image from top image")
		.setDesc("If an image is the first item in the note or below a Heading 1 at the top of the note, it will be used as the post's featured image. Always overridden by the \"ghost-featured-image\" property.")
		.addToggle((toggle) =>
			toggle
				.setValue(this.plugin.settings.inferFeaturedImageFromTopImage)
				.onChange(async (value) => {
					this.plugin.settings.inferFeaturedImageFromTopImage = value
					await this.plugin.saveSettings()
				})
		)
		new Setting(containerEl)
		.setName("Upload local images")
		.setDesc("Upload images in the note that are insided your vault to your Ghost blog. If an image has previously been uploaded, it won't be duplicated.")
		.addToggle((toggle) =>
			toggle
				.setValue(this.plugin.settings.uploadLocalImages)
				.onChange(async (value) => {
					this.plugin.settings.uploadLocalImages = value
					await this.plugin.saveSettings()
				})
		)

		new Setting(containerEl)
		.setName("Strip Wikilink formatting")
		.setDesc(createFragment(fragment => {
			fragment.appendText("Remove the square brackets around [[")
			fragment.createEl("a", {
				href: "https://obsidian.md/help/syntax#Internal%20links",
				text: "Wikilinks"
			})
			fragment.appendText("]] from your note before it is sent to Ghost. Internal Markdown links are not stripped.")
		}))
		.addToggle((toggle) => {
			toggle
				.setValue(this.plugin.settings.stripWikilinks)
				.onChange(async (value) => {
					this.plugin.settings.stripWikilinks = value
					await this.plugin.saveSettings()
				})
		})

		new Setting(containerEl)
		.setName("Update note with post properties")
		.setDesc("Update the note with the post's properties from Ghost after creating or updating it. This allows you to update the post by re-sending the note to Ghost.")
		.addToggle((toggle) =>
			toggle
				.setValue(this.plugin.settings.updateNoteWithPostProperties)
				.onChange(async (value) => {
					this.plugin.settings.updateNoteWithPostProperties = value
					await this.plugin.saveSettings()
				})
		)
		new Setting(containerEl)
		.setName("Overwrite protection")
		.setDesc("Your note will not be sent to Ghost if its linked Ghost post has been updated since it was last sent. You can force a note to send by changing the 'last-updated' property.")
		.addToggle((toggle) =>
			toggle
				.setValue(this.plugin.settings.overwriteProtection)
				.onChange(async (value) => {
					this.plugin.settings.overwriteProtection = value
					await this.plugin.saveSettings()
				})
		)
		new Setting(containerEl)
		.setName("Default email newsletter")
		.setDesc("The default newsletter to send published posts to.")
		.addDropdown(async dropdown => {
			dropdown
				.addOption("none", "None")
			if (this.plugin.settings.url && this.plugin.settings.adminTokenSecret) {
				const token = this.app.secretStorage.getSecret(this.plugin.settings.adminTokenSecret)
				if (!token) { return }
				const site = new Site(this.plugin.settings.url, token)
				const newsletters = await site.newsletters(true)
				for (let newsletter of newsletters) {
					dropdown.addOption(newsletter.slug, newsletter.name)
				}
				dropdown.setValue(this.plugin.settings.defaultNewsletter)
			} else {
				dropdown.setValue("none")
			}
			dropdown.onChange(async value => {
				this.plugin.settings.defaultNewsletter = value
				await this.plugin.saveSettings()
			})
		})

		new Setting(containerEl)
		.setName("Email only by default")
		.setDesc("Whether to publish posts as emails only by default, without displaying them on your website. Always overridden by the 'email-only' note property.")
		.addToggle((toggle) =>
			toggle
				.setValue(this.plugin.settings.defaultEmailOnly)
				.onChange(async (value) => {
					this.plugin.settings.defaultEmailOnly = value;
					await this.plugin.saveSettings();
				  })
		)
	}
}

