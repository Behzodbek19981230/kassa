import { isAxiosError } from 'axios';
import { getApiErrorMessage } from '@/lib/errors';

/** Fields of the whole form; their errors don't belong to any product row. */
const FORM_FIELDS = ['type_sklads', 'cr_date', 'comment'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

function firstText(value: unknown): string | undefined {
	if (typeof value === 'string') return value.trim() || undefined;
	if (!value || typeof value !== 'object') return undefined;
	for (const entry of Object.values(value)) {
		const text = firstText(entry);
		if (text) return text;
	}
	return undefined;
}

/**
 * What a refused save says about single rows, by row index; empty when it can't be told which row is wrong.
 * `items` comes in the rows' order, `{}` for the good ones. An "archived" error also has `items`, but those are
 * records (they have a `kind`), not rows.
 */
export function serverRowErrors(err: unknown, rowCount: number): Record<number, string> {
	if (!isAxiosError(err) || err.response?.status !== 400 || !isRecord(err.response.data)) return {};
	const data = err.response.data;
	const errors: Record<number, string> = {};

	if (data.items && typeof data.items === 'object') {
		for (const [index, entry] of Object.entries(data.items)) {
			if (!isRecord(entry) || 'kind' in entry || Number(index) >= rowCount) continue;
			const message = firstText(entry);
			if (message) errors[Number(index)] = message;
		}
	}

	// With a single product, anything that isn't about the whole form is about it.
	const isAboutForm = FORM_FIELDS.some((field) => field in data);
	if (Object.keys(errors).length === 0 && rowCount === 1 && !isAboutForm) {
		errors[0] = getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi');
	}
	return errors;
}
