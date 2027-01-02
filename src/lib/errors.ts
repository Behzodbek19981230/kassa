import { isAxiosError } from 'axios';

type ApiErrorData = string | { detail?: string; [field: string]: unknown } | undefined;

// Nested serializers return errors like `{ items: [{}, { count: ['...'] }] }`, so arrays and objects are walked depth-first.
function firstMessage(value: unknown): string | undefined {
	if (typeof value === 'string') return value.trim() || undefined;
	if (Array.isArray(value)) {
		for (const entry of value) {
			const message = firstMessage(entry);
			if (message) return message;
		}
		return undefined;
	}
	if (value && typeof value === 'object') {
		for (const entry of Object.values(value)) {
			const message = firstMessage(entry);
			if (message) return message;
		}
	}
	return undefined;
}

/** An error raised by the frontend whose message is written for the user. */
export class UserFacingError extends Error {}

/** Extracts a human-readable message from a DRF-style API error response, falling back to `fallback`. */
export function getApiErrorMessage(err: unknown, fallback: string): string {
	if (err instanceof UserFacingError) return err.message;
	if (!isAxiosError(err)) return fallback;

	const data = err.response?.data as ApiErrorData;
	// A crash returns Django's (or nginx's) HTML error page — never show the markup to the user.
	if (typeof data === 'string' && /^\s*</.test(data)) {
		const status = err.response?.status;
		return status ? `${fallback} (${status})` : fallback;
	}
	if (typeof data === 'string' && data.trim()) return data;
	if (data && typeof data === 'object') {
		const message = firstMessage(data.detail) ?? firstMessage(data);
		if (message) return message;
	}
	return fallback;
}

export interface BelowWorkerPriceItem {
	/** Order edit only: the line's position in the sent `items`, from 0. */
	item_index?: number;
	/** Sale confirmation only: the cart line's id. */
	cart_draft?: number;
	warehouse: number;
	sklad_product: number | null;
	name: string;
	price: string;
	worker_price: string;
}

/** The server's "sold below the worker price" refusal (`code: below_worker_price`), with every offending line. */
export function getBelowWorkerPriceError(err: unknown): { message: string; items: BelowWorkerPriceItem[] } | null {
	if (!isAxiosError(err)) return null;
	const data = err.response?.data as { code?: unknown; items?: unknown } | undefined;
	// DRF may wrap the code in a list.
	const code = Array.isArray(data?.code) ? data.code[0] : data?.code;
	if (code !== 'below_worker_price') return null;
	return {
		message: getApiErrorMessage(err, "Ishchi narxidan past narxda sotishga ruxsatingiz yo'q"),
		items: Array.isArray(data?.items) ? (data.items as BelowWorkerPriceItem[]) : [],
	};
}

const DISCOUNT_ERROR_KEYS = ['exchange_rate', 'all_summ_dollar', 'discount_amount', 'discount_som'] as const;

/** The server's messages about the money fields a discount touches, to show under each of them. */
export type DiscountErrors = Partial<Record<(typeof DISCOUNT_ERROR_KEYS)[number], string>>;

export function getDiscountErrors(err: unknown): DiscountErrors {
	if (!isAxiosError(err)) return {};
	const data = err.response?.data as Record<string, unknown> | undefined;
	if (!data || typeof data !== 'object') return {};
	return Object.fromEntries(DISCOUNT_ERROR_KEYS.map((key) => [key, firstMessage(data[key])]));
}

/** Like `getApiErrorMessage`, but also reads error bodies that arrive as a Blob (requests made with `responseType: 'blob'`). */
export async function getApiErrorMessageAsync(err: unknown, fallback: string): Promise<string> {
	if (isAxiosError(err) && err.response?.data instanceof Blob) {
		try {
			const parsed: unknown = JSON.parse(await err.response.data.text());
			const message = firstMessage((parsed as { detail?: unknown })?.detail) ?? firstMessage(parsed);
			if (message) return message;
		} catch {
			// Not JSON — fall through to the fallback.
		}
		return fallback;
	}
	return getApiErrorMessage(err, fallback);
}
