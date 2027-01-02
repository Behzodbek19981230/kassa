import { formatNumber, roundMoney } from '@/lib/number';

/**
 * A discount comes in dollars (`discount_amount`) and / or in so'm (`discount_som`); both may be set at once and are
 * never added together as they are. The so'm one's dollar value (`discount_som_dollar`) is worked out by the server.
 */
export function somToDollar(som: number | string | null | undefined, rate: number): number {
	return rate > 0 ? roundMoney((Number(som) || 0) / rate) : 0;
}

type Amount = number | string | null | undefined;

interface PaymentParts {
	rate: number;
	dollar: Amount;
	/** Cash so'm, card and transfers together. */
	som: number;
	changeDollar: Amount;
	changeSom: Amount;
	discountDollar: Amount;
	discountSom: Amount;
}

/**
 * `all_summ_dollar` of a sale or a client's debt payment: what was paid plus both discounts. The server checks it
 * with the same formula. Import and supplier payments keep the discount apart from the payment instead.
 */
export function paymentTotalDollar({ rate, dollar, som, changeDollar, changeSom, discountDollar, discountSom }: PaymentParts) {
	return roundMoney(
		(Number(dollar) || 0) +
			somToDollar(som - (Number(changeSom) || 0), rate) -
			(Number(changeDollar) || 0) +
			(Number(discountDollar) || 0) +
			somToDollar(discountSom, rate),
	);
}

/** [label, text] of the discounts that have a value; nothing when there is none. */
export function discountRows({ discount_amount, discount_som }: { discount_amount?: unknown; discount_som?: unknown }) {
	const rows: [label: string, text: string][] = [];
	if (Number(discount_amount) > 0) rows.push(['Chegirma ($)', `${formatNumber(Number(discount_amount), 2)} $`]);
	if (Number(discount_som) > 0) rows.push(["Chegirma (so'm)", `${formatNumber(Number(discount_som))} so'm`]);
	return rows;
}
