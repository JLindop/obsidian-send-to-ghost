import { App, MarkdownView } from "obsidian";
import { SendToGhostError } from "src/errors";
import { dateToLocalTime } from "src/local-date-time-processing";
import { errorNotice } from "src/obsidian/errorNotice";
import { SendToGhostNote } from "src/obsidian/SendToGhostNote";

export default async function overrideLastModified(app: App, view: MarkdownView ) {
	try {
		const note = new SendToGhostNote(view, app.fileManager, app)
		if (!note.postID) { throw new Error(SendToGhostError.noteNotSent) }
		const now = dateToLocalTime(new Date())
		await note.setLastUpdated(now)
	} catch(error) {
		errorNotice(error)
	}
}
