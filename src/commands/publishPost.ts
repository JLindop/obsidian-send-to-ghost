import { Settings } from "src/obsidian/settings";
import { App, MarkdownView, Notice } from "obsidian";
import { Site } from "src/ghost/Site";
import { SendToGhostNote } from "src/obsidian/SendToGhostNote";
import { Post } from "src/ghost/Post";
import { SendToGhostError } from "src/errors";
import { errorNotice } from "src/obsidian/errorNotice";

export default async function publishPost(app: App, settings: Settings, view: MarkdownView) {
	try {
		if (!settings.url) { throw new Error(SendToGhostError.emptyUrl) }
		const adminToken = app.secretStorage.getSecret(settings.adminTokenSecret ?? "")
		if (!adminToken) { throw new Error(SendToGhostError.emptyAdminToken) }
		const site = new Site(settings.url, adminToken)
		const currentNote = new SendToGhostNote(view, app.fileManager, app)
		const post = await Post.create(currentNote, settings, site)

		await site.createOrUpdatePost(post, settings.overwriteProtection, settings.updateNoteWithPostProperties, currentNote)
		// If any errors were encountered, they should have thrown by now
		new Notice("Your note was successfully sent to Ghost.")
	} catch(error) {
		errorNotice(error)
	}
}
