import { useCurrentCompany } from '@/lib/company';
import { toYuanPerDollar } from '@/pages/Logistics/money';

function convert(value: string, factor: number): string | null {
	if (!factor || !Number.isFinite(factor)) return null;
	if (value === '') return '';
	const num = Number(value);
	if (Number.isNaN(num)) return null;
	// Round to 2 decimals (what PriceInput accepts) and drop trailing zeros.
	return String(Number((num * factor).toFixed(2)));
}

/**
 * Converts between paired ¥ / $ price fields using today's yuan rate (yuan per 1 dollar).
 * Each converter returns null when no rate is set yet — the caller then leaves the other field alone.
 */
export function useYuanDollarConversion() {
	const { yuanExchangeRate } = useCurrentCompany();
	const yuanPerDollar = toYuanPerDollar(yuanExchangeRate?.dollar_per_yuan);

	return {
		yuanToDollar: (yuan: string) => convert(yuan, yuanPerDollar ? 1 / yuanPerDollar : 0),
		dollarToYuan: (dollar: string) => convert(dollar, yuanPerDollar),
	};
}
