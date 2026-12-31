import { RenderOptions, SendToGhostNote } from "src/obsidian/SendToGhostNote"
import { Settings, InferTitleFrom, PostContentFormat } from "src/obsidian/settings"
import {SendToGhostError} from "src/errors"
import { Site } from "./Site"
import { localTimeToDate } from "src/local-date-time-processing"

export class Post {
	id?: string
	content: string
	format: PostContentFormat
	title: string
	featuredImage?: string
	status: PostStatus
	slug?: string
	tags?: string[]
	authorEmails?: string[]
	publishAt?: Date
	lastUpdated?: Date
	newsletterSlug?: string
	emailOnly: boolean
	emailSegment?: string

	static async create(note: SendToGhostNote, settings: Settings, site: Site): Promise<Post> {
		const post = new Post()
		post.id = note.postID
		post.status = note.postStatus ?? settings.defaultPostStatus
		post.slug = note.postSlug
		post.tags = note.tags
		// TODO: Slug and featured image
		// Force-unwrap should be safe because we check settings.defaultAuthorEmail before doing it.
		post.authorEmails = note.authorEmails ?? settings.defaultAuthorEmail ? [settings.defaultAuthorEmail!] : undefined
		post.publishAt = localTimeToDate(note.publishAt)
		post.lastUpdated = localTimeToDate(note.lastUpdated)
		post.newsletterSlug = note.newsletter
		post.emailOnly = note.emailOnly ?? settings.defaultEmailOnly
		post.emailSegment = note.emailSegment
		post.format = settings.postUploadFormat
		if (note.postTitle) {
			post.title = note.postTitle
		} else {
			switch (settings.inferTitleFrom) {
				case InferTitleFrom.noteName:
					post.title = note.file.basename
					break

				case InferTitleFrom.firstHeading: {
					const heading = note.firstHeading
					if (heading) {
					post.title = heading
					} else {throw new Error(SendToGhostError.firstHeadingNotPresent)}
					break
				}

				case InferTitleFrom.none:
				throw new Error(SendToGhostError.titleNotSpecified)
			}
		}
		const removeFirstHeading = settings.inferTitleFrom === InferTitleFrom.firstHeading
		const renderOptions: RenderOptions = {
			site: site,
			replace: false,
			removeFirstHeading: removeFirstHeading,
			inferFeaturedImage: settings.inferFeaturedImageFromTopImage,
			stripComments: settings.stripComments,
			stripWikilinks: settings.stripWikilinks
		}
		switch (settings.postUploadFormat) {
			case PostContentFormat.direct: {
				const noteHTML = await note.html(renderOptions)
				post.content = noteHTML.content
				post.featuredImage = noteHTML.featuredImageUrl
				break
			}
			case PostContentFormat.markdown: {
				const markdown = await note.markdown(renderOptions)

				post.content = JSON.stringify({ // Lexical code for Markdown blocks.
					  root: {
						children: [
							{
							type: "markdown",
							version: 1,
							markdown: markdown.content
							}
						],
						direction: null,
						format: "",
						indent: 0,
						type: "root",
						version: 1
					  }
					})
					post.featuredImage = markdown.featuredImageUrl
				break
			}
			case PostContentFormat.html: {
				const html = await note.html(renderOptions)
				post.content = `<!--kg-card-begin: html-->\n` + html.content + `\n<!--kg-card-end: html-->`
				post.featuredImage = html.featuredImageUrl
				break
			}
		}
		return post
	}
}


export enum PostStatus {
	draft = "draft",
	published = "published",
	scheduled = "scheduled",
	sent = "sent"
}
