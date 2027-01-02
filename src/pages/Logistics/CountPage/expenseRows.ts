import { generateId } from '@/lib/utils';
import { amountNumber, type DualAmount, EMPTY_AMOUNT, savedAmount } from '@/pages/Logistics/money';
import type { CountExpensePayload, DocumentExpense, ExpenseKind } from '@/services/logistics/logistics.types';

/** One expense typed while receiving a cargo or a trip. The first row is always transport and is never removed. */
export interface ExpenseRow {
	key: string;
	kind: Exclude<ExpenseKind, 'extra'>;
	company: string;
	/** Set without `company` when the saved company couldn't be found any more: it has to be picked again. */
	companyName: string;
	amount: DualAmount;
	/** The name of an "other" expense. */
	note: string;
}

export const MAX_EXPENSES = 50;

export const newExpenseRow = (kind: ExpenseRow['kind']): ExpenseRow => ({
	key: generateId(),
	kind,
	company: '',
	companyName: '',
	amount: EMPTY_AMOUNT,
	note: '',
});

interface ExpenseDocument {
	transport_company: number | null;
	transport_company_name: string | null;
	expenses?: DocumentExpense[];
}

/**
 * The count replaces the whole list of expenses, so the form starts from what the document already has. A trip's
 * customs isn't one of them: it follows from the price of 1 kg of each product.
 */
export function initialExpenseRows(
	document: ExpenseDocument,
	companyIds: Record<string, number>,
	{ skipCustoms = false } = {},
): ExpenseRow[] {
	const rows = (document.expenses ?? []).flatMap((expense): ExpenseRow[] => {
		if (expense.kind === 'extra' || (skipCustoms && expense.kind === 'customs') || !(Number(expense.amount_yuan) > 0)) return [];
		const name = expense.logistics_company_name ?? '';
		const company = expense.logistics_company ?? companyIds[name];
		return [
			{
				key: String(expense.id),
				kind: expense.kind,
				company: company ? String(company) : '',
				companyName: name,
				amount: savedAmount(expense.amount_yuan, expense.amount_dollar),
				note: expense.note ?? '',
			},
		];
	});
	const transport = rows.filter((row) => row.kind === 'transport');
	const others = rows.filter((row) => row.kind !== 'transport');
	if (transport.length > 0) return [...transport, ...others];
	const first = {
		...newExpenseRow('transport'),
		company: document.transport_company ? String(document.transport_company) : '',
		companyName: document.transport_company_name ?? '',
	};
	return [first, ...others];
}

const hasAmount = (row: ExpenseRow) => amountNumber(row.amount) > 0;

export const hasTransport = (rows: ExpenseRow[]) => rows.some((row) => row.kind === 'transport' && hasAmount(row));

/** What is wrong with a row, shown under it. The first (transport) row may stay without an amount. */
export function expenseRowError(row: ExpenseRow, index: number): string {
	if (row.kind === 'other' && !row.note.trim()) return 'Xarajat nomini yozing';
	if (!hasAmount(row)) return index === 0 ? '' : 'Summasini yozing';
	if (!row.company && row.companyName) return `"${row.companyName}" topilmadi, firmani qaytadan tanlang`;
	if (row.kind !== 'other' && !row.company) return "Kimga to'lanishini tanlang";
	return '';
}

export function percentError(percent: string): string {
	return Number(percent) > 100 ? "Qo'shimcha xarajat 0 dan 100 gacha bo'lishi kerak" : '';
}

/** Only the currency the user typed is sent, with 2 decimals. */
export function toExpensesPayload(rows: ExpenseRow[]): CountExpensePayload[] {
	return rows.filter(hasAmount).map((row) => ({
		kind: row.kind,
		...(row.company && { logistics_company: Number(row.company) }),
		...(row.note.trim() && { note: row.note.trim() }),
		[row.amount.source === 'yuan' ? 'amount_yuan' : 'amount_dollar']: amountNumber(row.amount).toFixed(2),
	}));
}

export interface Sum {
	yuan: number;
	dollar: number;
}

export const addSums = (...sums: Sum[]): Sum =>
	sums.reduce((total, sum) => ({ yuan: total.yuan + sum.yuan, dollar: total.dollar + sum.dollar }), { yuan: 0, dollar: 0 });

/** Total of the typed amounts. `rate`: dollars per 1 yuan. */
export function sumExpenses(rows: ExpenseRow[], rate: number): Sum {
	return addSums(
		...rows.map(({ amount }) => {
			const value = amountNumber(amount);
			if (amount.source === 'yuan') return { yuan: value, dollar: value * rate };
			return { yuan: rate ? value / rate : 0, dollar: value };
		}),
	);
}

/** The extra percent is taken from the goods and every expense. */
export const percentOf = (sum: Sum, percent: string): Sum => {
	const part = (Number(percent) || 0) / 100;
	return { yuan: sum.yuan * part, dollar: sum.dollar * part };
};
