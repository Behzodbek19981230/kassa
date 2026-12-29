/** The fields of `values` that differ from the saved record; an empty text and `null` are the same thing. */
export function changedFields<T extends object>(values: T, saved: { [K in keyof T]?: T[K] | null }): Partial<T> {
	const entries = Object.entries(values) as [keyof T, T[keyof T]][];
	return Object.fromEntries(entries.filter(([key, value]) => value !== (saved[key] ?? ''))) as Partial<T>;
}
