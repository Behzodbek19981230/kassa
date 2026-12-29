import type { UnitCosts } from '@/services/logistics/logistics.types';

const LABELS: [keyof UnitCosts, string][] = [
	['goods', 'Tovar narxi'],
	['transport', 'Transport'],
	['customs', 'Rastamojka'],
	['extra', "Qo'shimcha"],
	['other', 'Boshqa'],
];

/** The cost columns of an item table. "Boshqa" is only shown when some row has it. */
export function unitCostColumns(items: { unit_costs?: UnitCosts | null }[]) {
	const hasOther = items.some((item) => Number(item.unit_costs?.other.yuan ?? 0) > 0);
	return LABELS.filter(([key]) => key !== 'other' || hasOther).map(([key, label]) => ({ key, label }));
}
