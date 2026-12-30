import { formatNumber } from '@/lib/number';

/** Digits kept of "1 $ = N ¥". */
export const YUAN_RATE_DECIMALS = 4;

/**
 * Dollars per 1 yuan. The API defines `dollar_per_yuan` that way (0.1379), but the header's rate form used to save yuan
 * per 1 dollar (7.25) into the same field, and old records and the rate history may still hold that. A yuan is worth far less than a dollar and a dollar more than one
 * yuan, so the value itself tells which of the two it is. Returns 0 when there is no rate.
 */
export function toDollarPerYuan(value: string | number | null | undefined): number {
	const rate = Number(value ?? 0);
	if (!Number.isFinite(rate) || rate <= 0) return 0;
	return rate > 1 ? 1 / rate : rate;
}

/** Yuan per 1 dollar, the way people say the rate (6.63), from a rate kept either way round. 0 when there is none. */
export function toYuanPerDollar(value: string | number | null | undefined): number {
	const rate = toDollarPerYuan(value);
	return rate ? Number((1 / rate).toFixed(YUAN_RATE_DECIMALS)) : 0;
}

/** `dollar_per_yuan` for the API from yuan per 1 dollar: "6.63" -> "0.15082956". */
export const toRatePayload = (yuanPerDollar: string) => (1 / Number(yuanPerDollar)).toFixed(8);

/** "1 $ = 6,63 ¥", the way the header shows it, from a rate kept either way round. */
export function formatYuanRate(value: string | number | null | undefined): string {
	const rate = toYuanPerDollar(value);
	return rate ? `1 $ = ${rate.toLocaleString('ru-RU', { maximumFractionDigits: YUAN_RATE_DECIMALS })} ¥` : '';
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
const SHOWN_DECIMALS = 2;

/** Text of a converted or saved amount. One that would round to 0 keeps its digits, so it doesn't look empty. */
export function amountText(value: number) {
	if (!Number.isFinite(value) || !value) return '';
	return String(Number(value.toFixed(SHOWN_DECIMALS)) || Number(value.toFixed(PRICE_DECIMALS)));
}

export function typeYuan(yuan: string, rate: number): DualAmount {
	return { yuan, dollar: yuan && rate ? amountText(Number(yuan) * rate) : '', source: 'yuan', value: yuan };
}

export function typeDollar(dollar: string, rate: number): DualAmount {
	return { yuan: dollar && rate ? amountText(Number(dollar) / rate) : '', dollar, source: 'dollar', value: dollar };
}

/** An amount from the backend; sent back unchanged (all its digits) unless the user edits it. */
export function savedAmount(yuan: string | undefined, dollar: string | undefined): DualAmount {
	if (!Number(yuan)) return EMPTY_AMOUNT;
	return { yuan: amountText(Number(yuan)), dollar: amountText(Number(dollar)), source: 'yuan', value: String(yuan) };
}

export const amountNumber = (amount: DualAmount) => Number(amount.value) || 0;

/** `{ price_yuan: '36.25' }` or `{ price_dollar: '5' }`: only the currency the user typed. */
export function amountPayload<P extends string>(prefix: P, amount: DualAmount) {
	return { [`${prefix}_${amount.source}`]: String(amountNumber(amount) ? amount.value : 0) } as Partial<
		Record<`${P}_yuan` | `${P}_dollar`, string>
	>;
}

export const formatYuan = (value: string | number | null | undefined) => `${formatNumber(value ?? 0, SHOWN_DECIMALS)} ¥`;
export const formatDollar = (value: string | number | null | undefined) =>
	`${formatNumber(value ?? 0, SHOWN_DECIMALS)} $`;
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
