import { requestUrl } from "obsidian"
import { SendToGhostError } from "src/errors"
import { SendToGhostNote } from "src/obsidian/SendToGhostNote"
import { JWT } from "./jwt"
import { Post, PostStatus } from "./Post"
import { PostContentFormat } from "src/obsidian/settings"

export class Site {
	address: string
	#token: JWT
	#endpoint(input: string) { return this.address + "/ghost/api/admin" + input }

	constructor(address: string, token: string) {
		this.address = address
		this.#token = new JWT(token)
	}

	async createOrUpdatePost(post: Post, overwriteProtection: boolean, updateNoteProperties: boolean, note?: SendToGhostNote) {
		const postContent: GhostPost = {
			id: post.id,
			title: post.title,
			feature_image: post.featuredImage,
			status: post.status,
			authors: post.authorEmails,
			slug: post.slug,
			tags: post.tags,
			published_at: post.publishAt?.toISOString()
		}
		if (post.format == PostContentFormat.markdown) {
			postContent.lexical = post.content
		} else {
			postContent.html = post.content
		}

		const params = new URLSearchParams()
		if (post.format != PostContentFormat.markdown) {
			params.append("source", "html")
		}

		if (post.status == PostStatus.published || post.status == PostStatus.scheduled) {
			if (post.newsletterSlug) {
				params.append("newsletter", post.newsletterSlug)
				if (post.emailSegment) {
					params.append("email_segment", post.emailSegment)
				}
			}
		}

		if (post.id) { // Update an existing post
			const response = await this.#apiCall({
				endpoint: `/posts/${post.id}/`,
				method: "GET"
			}) as {posts: GhostPost[]}
			const existingPost = response.posts[0]
			const updatedAt = new Date(existingPost.updated_at!)
			updatedAt.setSeconds(0)
			if (overwriteProtection && (!post.lastUpdated || updatedAt > post.lastUpdated)) {
				throw new Error(SendToGhostError.noteTooOld)
			}
			// There are some weird edge-cases with updating scheduled posts, so they are reverted to draft first.
			if (post.status == PostStatus.scheduled) {
				const draftResponse = await this.#apiCall({
					endpoint: `/posts/${post.id}`,
					method: "PUT",
					body: JSON.stringify({
						posts: [
							{
								status: PostStatus.draft,
								updated_at: existingPost.updated_at
							}
						]
					})
				}) as {posts: GhostPost[]}
				const draftPost = draftResponse.posts[0]
				postContent.updated_at = draftPost.updated_at
			} else {
				postContent.updated_at = existingPost.updated_at
			}

			const putResponse = await this.#apiCall({
				endpoint: `/posts/${post.id}/`,
				method: "PUT",
				body: JSON.stringify({posts: [postContent]}),
				params: params
			}) as {posts: GhostPost[]}
			const responsePost = putResponse.posts[0]
			await note?.setLastUpdated(responsePost.updated_at!)
			if (updateNoteProperties) {
				await note?.updateFrontmatter(responsePost, true)
			}
		} else { // Create a new post
			let responsePost: GhostPost
			postContent.status = PostStatus.draft
			const draftResponse = await this.#apiCall({
				endpoint: "/posts/",
				method: "POST",
				body: JSON.stringify({posts: [postContent]}),
			}) as {posts: GhostPost[]}

			/* Scheduled and published posts need to be sent as drafts then edited for newsletters to work.
			See: https://www.spectralwebservices.com/blog/how-to-schedule-an-email-only-newsletter-in-ghost/ */
			if (post.status != PostStatus.draft) {
				const draftPost = draftResponse.posts[0]
				const response = await this.#apiCall({
					// Force-unwrapping is safe because posts *from* Ghost should always have an ID
					endpoint: `/posts/${draftPost.id!}/`,
					method: "PUT",
					body: JSON.stringify({
						posts: [
							{
								published_at: post.publishAt?.toISOString(),
								status: post.status,
								updated_at: draftPost.updated_at
							}
						]
					}),
					params: params
				}) as {posts: GhostPost[]}
				responsePost = response.posts[0]
			} else {
				responsePost = draftResponse.posts[0]
			}

			if (updateNoteProperties) {
				await note?.updateFrontmatter(responsePost, true) // This is safe because responses *should* always contain IDs.
			}
		}
	}

	async uploadImage(image: ArrayBuffer, fileName: string, contentType: string): Promise<string> {
		let form = new FormData()
		// This is a bit of a hack, but JPEG is the only content type whose extension doesn't match its mime type
		if (contentType === "jpg") {
			contentType = "jpeg"
		}
		form.append("purpose", "image")
		const blob = new Blob([image], {
			type: `image/${contentType}`
		})
		form.append("file", blob, fileName)
		let body = await this.#formArrayBuffer(form)
		const response = await this.#apiCall({
			endpoint: "/images/upload",
			method: "POST",
			body: body.data,
			contentType: `multipart/form-data; charset=utf-8; boundary=${body.boundry}`
		}) as {images: GhostImage[]}
		const responseImage = response.images[0]
		return responseImage.url
	}

	async newsletters(gracefullFail: boolean = false): Promise<Newsletter[]> {
		try {
			const params = new URLSearchParams({"fields": "name,slug"})
			const response = await this.#apiCall({
				method: "GET",
				endpoint: "/newsletters/",
				params: params
			}) as {newsletters: Newsletter[]}
			return response.newsletters
		} catch(error) {
			if (gracefullFail) {
				return []
			} else {
				throw error
			}
		}
	}

	async #apiCall(config: GhostAPICall): Promise<unknown> {
		const params = config.params ? "?" + config.params.toString() : ""
		const url = this.#endpoint(config.endpoint + params)
		const headers: Record<string, string> = {
			"Authorization": `Ghost ${await this.#token.token()}`,
			"Content-Type": config.contentType ?? "application/json;charset=utf-8"
		}
		const response = await requestUrl({
		url: url,
			method: config.method,
			body: config.body,
			headers: headers
		})
		switch (response.status) {
			case 200:
			case 201:
				break
			case 401:
				throw new Error(SendToGhostError.unauthorised)
			case 403:
				throw new Error(SendToGhostError.forbidden)
			case 415:
				throw new Error(SendToGhostError.unsupportedMediaType)
			default:
				console.error(response.json)
				throw new Error("Unknown) HTTP error " + response.status)

		}
		return response.json
	}

	async #formArrayBuffer(form: FormData): Promise<FormDataArrayBuffer> {
		const response = new Response(form)
		/* Extract boundary data from content-type header. Force-unwrapping because the app itself
		 is creating the response (as opposed to receiving it from somewhere else) so it's safe to
		assume that it has the headers we need. */
		const contentType = response.headers.get("Content-Type")!
		const boundry = contentType.match(/boundary=(\S+)/)![1]
		const buffer = await response.arrayBuffer()
		return {
			data: buffer,
			boundry: boundry
		}

	}
}

export interface GhostPost {
	id?: string
	title: string
	feature_image?: string
	html?: string,
	lexical?: string
	status: string
	authors?: string[]
	slug?: string
	tags?: string[]
	published_at?: string // ISO 8601 timestamp
	emailOnly?: boolean
	updated_at?: string
	newsletter?: {
		name: string
		slug: string
	} | null
}

interface GhostImage {
	url: string
	ref: string
}

interface GhostAPICall {
	endpoint: string
	method: HttpMethod
	body?: string | ArrayBuffer
	params?: URLSearchParams
	contentType?: string
}

export interface Newsletter {
	name: string,
	slug: string
}

interface FormDataArrayBuffer {
	data: ArrayBuffer,
	boundry: string
}

type HttpMethod = "GET" | "POST" | "PUT"
