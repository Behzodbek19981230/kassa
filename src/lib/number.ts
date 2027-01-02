/** Formats a number (or numeric string) with space thousand separators, for display. */
export function formatNumber(value: number | string | null | undefined, decimals?: number): string {
	if (value === null || value === undefined || value === '') return '';
	const num = Number(value);
	if (Number.isNaN(num)) return String(value);

	const fixed = decimals !== undefined ? num.toFixed(decimals) : String(num);
	const [intPart, decPart] = fixed.split('.');
	const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
	return decPart !== undefined ? `${grouped}.${decPart}` : grouped;
}

/**
 * Whether two product sizes are the same. A size is free text ("24", "60x120", "1(3Litr)"), so it is compared as a
 * number only when both are numbers ("24" and "24.00").
 */
export function sameSize(a: number | string, b: number | string): boolean {
	const [x, y] = [String(a).trim(), String(b).trim()];
	return x === y || (x !== '' && y !== '' && Number(x) === Number(y));
}

/** Rounds a computed money value to 2 decimal places before sending it to the backend. */
export function roundMoney(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}
