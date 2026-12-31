import { Notice } from "obsidian";

export function errorNotice(error: unknown) {
	let errorMessage: string = error instanceof Error ? error.message : "Unknown error"
	new Notice("Send to Ghost error: " + errorMessage)
}
