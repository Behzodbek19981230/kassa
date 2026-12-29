import { formatNumber } from '@/lib/number';

/**
 * Dollars per 1 yuan. The API guide defines `dollar_per_yuan` that way (0.1379), but the header's rate form has always
 * saved yuan per 1 dollar (7.25) into the same field. A yuan is worth far less than a dollar and a dollar more than one
 * yuan, so the value itself tells which of the two it is. Returns 0 when there is no rate.
 */
export function toDollarPerYuan(value: string | number | null | undefined): number {
	const rate = Number(value ?? 0);
	if (!Number.isFinite(rate) || rate <= 0) return 0;
	return rate > 1 ? 1 / rate : rate;
}

/**
 * One price in two linked inputs. `value` in `source` currency is what goes to the backend: exactly what the user typed
 * (or what the backend sent, when untouched). `yuan` and `dollar` are the texts shown.
 */
export interface DualAmount {
	yuan: string;
	dollar: string;
	source: 'yuan' | 'dollar';
	value: string;
}

export const EMPTY_AMOUNT: DualAmount = { yuan: '', dollar: '', source: 'yuan', value: '' };

/** Digits kept in the inputs. The API stores prices with 6. */
export const PRICE_DECIMALS = 6;
const SHOWN_DECIMALS = 4;

const trim = (value: number) => (Number.isFinite(value) && value ? String(Number(value.toFixed(SHOWN_DECIMALS))) : '');

export function typeYuan(yuan: string, rate: number): DualAmount {
	return { yuan, dollar: yuan && rate ? trim(Number(yuan) * rate) : '', source: 'yuan', value: yuan };
}

export function typeDollar(dollar: string, rate: number): DualAmount {
	return { yuan: dollar && rate ? trim(Number(dollar) / rate) : '', dollar, source: 'dollar', value: dollar };
}

/** An amount from the backend; sent back unchanged (all its digits) unless the user edits it. */
export function savedAmount(yuan: string | undefined, dollar: string | undefined): DualAmount {
	if (!Number(yuan)) return EMPTY_AMOUNT;
	return { yuan: trim(Number(yuan)), dollar: trim(Number(dollar)), source: 'yuan', value: String(yuan) };
}

export const amountNumber = (amount: DualAmount) => Number(amount.value) || 0;

/** `{ price_yuan: '36.25' }` or `{ price_dollar: '5' }`: only the currency the user typed. */
export function amountPayload<P extends string>(prefix: P, amount: DualAmount) {
	return { [`${prefix}_${amount.source}`]: String(amountNumber(amount) ? amount.value : 0) } as Partial<
		Record<`${P}_yuan` | `${P}_dollar`, string>
	>;
}

export const formatYuan = (value: string | number | null | undefined, digits = 2) => `${formatNumber(value ?? 0, digits)} ¥`;
export const formatDollar = (value: string | number | null | undefined, digits = 2) =>
	`${formatNumber(value ?? 0, digits)} $`;
/** Quantities may arrive as "995.00"; they are always whole. */
export const formatCount = (value: string | number | null | undefined) =>
	value === null || value === undefined ? '' : formatNumber(Number(value));

/** Cubic metres of `quantity` pieces with sizes in centimetres. */
export function volumeM3(size: { width: string; length: string; height: string }, quantity: number) {
	return (Number(size.width) * Number(size.length) * Number(size.height) * quantity) / 1_000_000;
}

export function formatSize(size: { width: string; length: string; height: string }) {
	return [size.width, size.length, size.height].map((v) => formatNumber(Number(v))).join(' × ');
}
