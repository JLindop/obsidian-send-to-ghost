import { FileManager, MarkdownView, MarkdownRenderer, App, Component, TFile, EmbedCache, getFrontMatterInfo, Notice } from "obsidian"
import { PostStatus } from "src/ghost/Post"
import { GhostPost, Site } from "src/ghost/Site"
import { SendToGhostError } from "src/errors"
import { isoToLocalTime } from "src/local-date-time-processing"


export class SendToGhostNote {
	#app: App
	file: TFile
	firstHeading?: string
	cachedEmbeds?: EmbedCache[]
	postID?: string
	postTitle?: string
	postSlug?: string
	featuredImage?: string
	authorEmails?: string[]
	postStatus?: PostStatus
	tags?: string[]
	newsletter?: string
	emailOnly?: boolean
	emailSegment?: string
	publishAt?: LocalDateTime
	lastUpdated?: LocalDateTime
	fileManager: FileManager
	static #frontMatterMap: Record<string, string> = {
		postID: "post-id",
		postTitle: "post-title",
		postSlug: "post-slug",
		featuredImage: 'featured-image',
		authorEmails: "authors",
		postStatus: "post-status",
		tags: "post-tags",
		newsletter: "newsletter",
		emailOnly: "email-only",
		emailSegment: "email-segment",
		publishAt: "publish-at",
		lastUpdated: "last-updated"
	}

	async markdown(options: RenderOptions): Promise<RenderResult> {
		const text = await this.#app.vault.cachedRead(this.file)
		// Matches common path extensions for images: jpg, png, webp, heic, etc.
		const imageRegex = /\.(png|jpe?g|hei[cf]|gif|webp)$/
		const remoteEmbedRegex = /https?:\/\//
		// The featured image only needs to be inferred if there is no featured-image property set.
		let existingImages: LocalRemoteImageMap = this.#app.loadLocalStorage("sendToGhostImages") ?? {}
		let trimFeaturedImage = false
		let featuredImageRemotePath: string | undefined = undefined
		const embeds = this.cachedEmbeds

		processFeaturedImage: if (this.featuredImage) {
			if (remoteEmbedRegex.test(this.featuredImage)) { break processFeaturedImage }
			const imageFormat = this.featuredImage.match(imageRegex)
			if (!imageFormat) { throw new Error(SendToGhostError.featuredImageIsNotImage) }
			let remotePath = existingImages[this.featuredImage]
			if (!remotePath) {
				const imageFile = this.#app.vault.getFileByPath(this.featuredImage)
				if (!imageFile) { throw new Error(SendToGhostError.featuredImagePathInvalid) }
				const imageBuffer = await this.#app.vault.readBinary(imageFile)
				remotePath = await options.site.uploadImage(imageBuffer, imageFile.name, imageFormat[1])
				featuredImageRemotePath = remotePath
				existingImages[this.featuredImage] = remotePath
			} else {
				featuredImageRemotePath = remotePath
			}
		}
		if (!embeds) {
			let textToModify = text
			if (options.stripComments) { textToModify = this.#removeComments(textToModify) }
			if (options.stripWikilinks) { textToModify = this.#removeWikilinks(textToModify) }
			return {content: this.#trimMetadata(textToModify, options.removeFirstHeading), featuredImageUrl: featuredImageRemotePath}
		}


		let remoteImages: Record<string, string> = {}
		try {
			for (let embed of embeds) {
				const imageFormat = embed.link.match(imageRegex)
				if (!imageFormat) { continue }

				let remotePath = existingImages[embed.link]
				if (!remotePath) {
					const imageFile = this.#app.metadataCache.getFirstLinkpathDest(embed.link, "/")
					if (!imageFile) {
						/* Update image cache before throwing so that images which were successfully uploaded
						 aren't uploaded again. */
						this.#app.saveLocalStorage("sendToGhostImages", existingImages)
						throw new Error(`${embed.link}) ${SendToGhostError.imageNotFound}`)
					 }
					const imageBuffer = await this.#app.vault.readBinary(imageFile)
					new Notice(`Uploading ${imageFile.name}...`)
					remotePath = await options.site.uploadImage(imageBuffer, imageFile.name, imageFormat[1])
					existingImages[embed.link] = remotePath
				}
				remoteImages[remotePath] = embed.original

			}
		} catch (error) {
			// Save cache before throwing to avoid un-necessary re-uploads
			this.#app.saveLocalStorage("sendToGhostImages", existingImages)
			throw error
		}
		this.#app.saveLocalStorage("sendToGhostImages", existingImages)
		// the featuredImage property always overrides the inferred featured image
		let featuredImage = this.featuredImage
		inferFeaturedImage: if (options.inferFeaturedImage && !this.featuredImage) {
			const trimmedText = this.#trimMetadata(text, options.removeFirstHeading, false)
			const embedRegex = /^!(?:\[\[.+\]\]|\[.*\]\(.+\))/
			if (!embedRegex.test(trimmedText)) { break inferFeaturedImage }

			const featuredImagePath = embeds[0].link
			// If the featured image isn't in existingImages, that means it's already a remote image.
			featuredImage = existingImages[featuredImagePath] ?? featuredImagePath
			trimFeaturedImage = true
		}
		// This file might need to overwrite the note with the new image URLs, so we can't use cachedRead
		let textToModify = await this.#app.vault.read(this.file)
		if (options.stripComments) {
			textToModify = this.#removeComments(textToModify)
		}

		if (options.stripWikilinks) {
			textToModify = this.#removeWikilinks(textToModify)
		}

		for (let url in remoteImages) {
			const stringToReplace = remoteImages[url]
			textToModify = this.#replaceEmbed({
				originalText: textToModify,
				insertString: url,
				stringToReplace: stringToReplace
			})
		}
		const textToReturn = this.#trimMetadata(textToModify, options.removeFirstHeading, trimFeaturedImage)
		if (options.replace) {
			await this.#app.vault.modify(this.file, textToModify)
		}

		return {content: textToReturn, featuredImageUrl: featuredImage}
	}

	async html(options: RenderOptions): Promise<RenderResult> { // https://forum.obsidian.md/t/how-to-get-the-rendered-markdown-html/91020/7
		const component = new Component()
		component.load()
		const renderDiv = createDiv()
		const markdown = await this.markdown(options)
		await MarkdownRenderer.render(this.#app, markdown.content, renderDiv, "", component)
		const html = renderDiv.innerHTML
		component.unload()
		return {content: html, featuredImageUrl: markdown.featuredImageUrl}
	}

	async updateFrontmatter(post: GhostPost, createNewFields: boolean) {
		this.postID = post.id
		this.emailOnly = post.emailOnly
		this.newsletter = post.newsletter?.slug
		if (post.updated_at) { this.lastUpdated = isoToLocalTime(post.updated_at) }
		if (post.published_at) { this.publishAt = isoToLocalTime(post.published_at) }


		switch (post.status) {
			case "published":
				this.postStatus = PostStatus.published
				break
			case "draft":
				this.postStatus = PostStatus.draft
				break
			case "scheduled":
				this.postStatus = PostStatus.scheduled
				break
		}
		await this.#updateFrontmatter(createNewFields)

	}
	async setPostID(id: string) {
		await this.#setFrontmatter("post-id", id)
	}

	async setLastUpdated(timestamp: string) {
		await this.#setFrontmatter("last-updated", timestamp)
	}
	constructor(note: MarkdownView, fileManager: FileManager, app: App) {
		if (note.file) {
			this.#app = app
			this.file = note.file
			this.cachedEmbeds = app.metadataCache.getFileCache(this.file)?.embeds
			const frontMatter = app.metadataCache.getFileCache(this.file)?.frontmatter
			this.fileManager = fileManager
			if (frontMatter) {
				this.postID = frontMatter["post-id"]
				this.postTitle = frontMatter["post-title"]
				this.postSlug = frontMatter["post-slug"]
				this.featuredImage = frontMatter['featured-image']
				this.authorEmails = frontMatter["authors"]
				this.postStatus = frontMatter["post-status"]
				this.tags = frontMatter["post-tags"]
				this.newsletter = frontMatter["newsletter"]
				this.emailOnly = frontMatter["email-only"]
				this.emailSegment = frontMatter["email-segment"]
				this.publishAt = frontMatter["publish-at"]
				this.lastUpdated = frontMatter["last-updated"]
			}

			const cachedHeadings = app.metadataCache.getFileCache(note.file)?.headings
			if (cachedHeadings) {
				let heading = cachedHeadings[0]
				if (heading.level === 1) {
					this.firstHeading = heading.heading
				}
			}
		} else { throw new Error(SendToGhostError.noFileInNote) }
	}

	async #updateFrontmatter(force: boolean) {
		await this.#app.fileManager.processFrontMatter(this.file, (frontMatter) => {
			for (const property in this) {
				if (property in SendToGhostNote.#frontMatterMap) {
					const frontMatterKey = SendToGhostNote.#frontMatterMap[property]
					if (frontMatter[frontMatterKey] || force) {
							frontMatter[frontMatterKey] = this[property]
					}
				}
			}
		})
	}

	async #setFrontmatter(key: string, value: unknown) { // Unfortunately the front-matter API is not type-safe.
		const fileManager = this.#app.fileManager
		await fileManager.processFrontMatter(this.file, (frontMatter) => {
			frontMatter[key] = value
		})
	}

	#replaceEmbed(options: ReplaceOptions) {
		const { originalText, insertString, stringToReplace, altText } = options

		const newEmbed = `![${altText ?? ""}](${insertString})`
		const newString = originalText.replaceAll(stringToReplace, newEmbed)
		return newString
	}

	#trimMetadata(text: string, removeFirstHeading: boolean, removeFeaturedImage: boolean = false): string {
		let processedText = text.slice(getFrontMatterInfo(text).contentStart)
		if (removeFirstHeading) {
			/* Matches a Markdown H1 (a single # followed by a space and characters)
			at the beginning of a line, followed by an optional line break. */
			const headingRegex = /(?:\n|^)# .+\n?/
			processedText = removePattern(processedText, headingRegex)
		} if (removeFeaturedImage) {
			/* Matches either a standard Markdown image "![]()" or an Obsidian embed "![[]]", followed by a line break.
			Assume the caller has checked it is actually an image and not another type of embed.*/
			const featuredImageRegex = /^!(?:\[\[.+\]\]|\[.*\]\(.+\))\n+/
			processedText = removePattern(processedText, featuredImageRegex)
		}
		return processedText

		function removePattern(text: string, pattern: RegExp): string {
			const match = pattern.exec(text)
			if (match) {
				const endPosition = match.index + match[0].length
				return text.slice(endPosition)
			} else {
				return text
			}
		}
	}
	#removeComments(text: string): string {
		// Matches a comment (HTML or Obsidian %% syntax)
		let commentsRegex = / ?(?:%%[\s\S]*?%%|<!--[\s\S]*?-->)/g
		const newText = text.replaceAll(commentsRegex, "")
		return newText
	}
	#removeWikilinks(text: string): string {
		// Matches a Markdown [[Wikilink]] not preceded by a ! (which would make it an ![[embed]])
		let wikilinkRegex = /([^!])\[\[(?:[^\n\]]+?\|)?(.*?)\]\]/g
		const newText = text.replaceAll(wikilinkRegex, "$1$2")
		return newText
	}
}

export interface RenderOptions {
	site: Site
	replace: boolean
	removeFirstHeading: boolean
	inferFeaturedImage: boolean
	stripComments: boolean
	stripWikilinks: boolean
}

export interface RenderResult {
	content: string
	featuredImageUrl?: string
}

export interface ReplaceOptions {
	originalText: string
	insertString: string
	stringToReplace: string
	altText?: string
}

type LocalRemoteImageMap = Partial<Record<string, string>>
export type LocalDateTime = string
