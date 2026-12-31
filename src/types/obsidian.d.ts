import "obsidian"
import { PostStatus } from "src/ghost/Post"

declare module "obsidian" {
	export interface FrontMatterCache {
		"post-id"?: string,
		"post-title"?: string,
		"post-slug"?: string,
		"featured-image"?: string,
		"authors"?: string[],
		"post-status"?: PostStatus,
		"post-tags"?: string[],
		"newsletter"?: string,
		"email-only"?: boolean,
		"email-segment": string,
		"publish-at"?: string,
		"last-updated"?: string
	}
	export interface App {
		loadLocalStorage(key: string): unknown
	}
	export interface FileManager {
		processFrontMatter(file: TFile, fn: (frontmatter: Record<string, unknown>) => void, options?: DataWriteOptions): Promise<void>;
	}
}
