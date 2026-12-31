export function dateToLocalTime(date: Date): string
export function dateToLocalTime(date?: Date): string | undefined
export function dateToLocalTime(date?: Date) {
	if (!date) { return }
	const localTimeDate = new Date(date.valueOf() - (date.getTimezoneOffset() * 60000))
	return localTimeDate.toISOString().slice(0, -8)
}

export function localTimeToDate(time: string): Date
export function localTimeToDate(time?: string): Date | undefined
export function localTimeToDate(time?: string) {
	if (!time) { return }
	let localTimeDate = new Date(time)
	return localTimeDate
}

export function isoToLocalTime(iso: string): string {
	const date = new Date(iso)
	return dateToLocalTime(date)
}