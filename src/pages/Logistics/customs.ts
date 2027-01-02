import { roundMoney } from '@/lib/number';
import type { DocumentExpense } from '@/services/logistics/logistics.types';

/**
 * Customs of one row of a trip: price of 1 kg × weight of one piece × quantity. The yuan follows from the unrounded
 * dollars. `rate`: dollars per 1 yuan. null while the price or the weight is missing.
 */
export function customsSum(
	perKg: string | undefined,
	weightKg: string | undefined,
	quantity: number,
	rate: number,
): { yuan: string; dollar: string } | null {
	const dollar = Number(perKg || 0) * Number(weightKg || 0) * quantity;
	if (!(dollar > 0)) return null;
	return { yuan: String(rate ? roundMoney(dollar / rate) : 0), dollar: String(roundMoney(dollar)) };
}

/** A saved price as the text of its input. */
export const perKgText = (value: string | null | undefined) => (Number(value) > 0 ? String(Number(value)) : '');

/** Who the saved customs of a trip is owed to. The id may be missing when only the name came back. */
export function savedCustomsCompany(expenses: DocumentExpense[] | undefined, companyIds: Record<string, number> = {}) {
	const saved = (expenses ?? []).find((expense) => expense.kind === 'customs');
	const name = saved?.logistics_company_name ?? '';
	const id = saved?.logistics_company ?? companyIds[name];
	return { company: id ? String(id) : '', companyName: name };
}
