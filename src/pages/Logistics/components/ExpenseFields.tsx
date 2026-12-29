import { useMemo, useState } from 'react';
import { Combobox, FormField, PriceInput } from '@/components/ui';
import { DualAmountField } from '@/pages/Logistics/components/DualAmountInput';
import { amountNumber, amountPayload, type DualAmount, EMPTY_AMOUNT, savedAmount } from '@/pages/Logistics/money';
import { loadActiveCompanyOptions, withSavedOption } from '@/pages/Logistics/options';
import type { DocumentExpense, ExpensePayloadFields } from '@/services/logistics/logistics.types';

/** The transport / customs / extra-percent block, the same on a cargo and on a trip. */
export interface ExpenseForm {
	transportCompany: string;
	transportName: string;
	transport: DualAmount;
	customsCompany: string;
	customsName: string;
	customs: DualAmount;
	extraPercent: string;
}

export const EMPTY_EXPENSES: ExpenseForm = {
	transportCompany: '',
	transportName: '',
	transport: EMPTY_AMOUNT,
	customsCompany: '',
	customsName: '',
	customs: EMPTY_AMOUNT,
	extraPercent: '',
};

/** The form's own expenses of a saved document; the ones added later are kept by the backend. */
export function savedExpenses(document: {
	transport_company: number | null;
	transport_company_name: string | null;
	expenses?: DocumentExpense[];
}): ExpenseForm {
	const own = (kind: DocumentExpense['kind']) => document.expenses?.find((e) => e.kind === kind && !e.is_added);
	const transport = own('transport');
	const customs = own('customs');
	const percent = Number(own('extra')?.percent ?? 0);
	return {
		transportCompany: document.transport_company ? String(document.transport_company) : '',
		transportName: document.transport_company_name ?? '',
		transport: savedAmount(transport?.amount_yuan, transport?.amount_dollar),
		customsCompany: customs?.logistics_company ? String(customs.logistics_company) : '',
		customsName: customs?.logistics_company_name ?? '',
		customs: savedAmount(customs?.amount_yuan, customs?.amount_dollar),
		extraPercent: percent ? String(percent) : '',
	};
}

export function expensePayload(form: ExpenseForm): ExpensePayloadFields {
	return {
		transport_company: form.transportCompany ? Number(form.transportCompany) : null,
		...amountPayload('transport', form.transport),
		customs_company: form.customsCompany ? Number(form.customsCompany) : null,
		...amountPayload('customs', form.customs),
		extra_percent: Number(form.extraPercent) ? form.extraPercent : null,
	};
}

export function expenseError(form: ExpenseForm): string {
	if (!form.transportCompany) return 'Transport logistikani tanlang';
	if (amountNumber(form.customs) > 0 && !form.customsCompany) return 'Rastamojkani tanlang';
	return '';
}

export default function ExpenseFields({
	value,
	onChange,
	rate,
}: {
	value: ExpenseForm;
	onChange: (value: ExpenseForm) => void;
	rate: number;
}) {
	const set = (patch: Partial<ExpenseForm>) => onChange({ ...value, ...patch });
	// The companies of the document being edited, in case they have been deleted since.
	const [initial] = useState(value);
	const loadTransport = useMemo(
		() => withSavedOption(loadActiveCompanyOptions, { value: initial.transportCompany, label: initial.transportName }),
		[initial],
	);
	const loadCustoms = useMemo(
		() => withSavedOption(loadActiveCompanyOptions, { value: initial.customsCompany, label: initial.customsName }),
		[initial],
	);

	return (
		<div className='grid gap-x-4 gap-y-3 md:grid-cols-2'>
			<FormField label='Transport logistika' required horizontal={false} className='mb-0'>
				<Combobox
					value={value.transportCompany}
					selectedLabel={value.transportName}
					onChange={(id, option) => set({ transportCompany: id, transportName: option?.label ?? '' })}
					loadOptions={loadTransport}
				/>
			</FormField>
			<DualAmountField
				label='Xizmat narxi'
				amount={value.transport}
				onChange={(transport) => set({ transport })}
				rate={rate}
			/>
			<FormField label='Rastamojka' horizontal={false} className='mb-0'>
				<Combobox
					value={value.customsCompany}
					selectedLabel={value.customsName}
					onChange={(id, option) => set({ customsCompany: id, customsName: option?.label ?? '' })}
					loadOptions={loadCustoms}
					clearable
				/>
			</FormField>
			<DualAmountField
				label='Rastamojka narxi'
				amount={value.customs}
				onChange={(customs) => set({ customs })}
				rate={rate}
			/>
			<FormField label="Qo'shimcha xarajat, %" horizontal={false} className='mb-0'>
				<PriceInput
					aria-label="Qo'shimcha xarajat, foiz"
					placeholder='0'
					value={value.extraPercent}
					onChange={(extraPercent) => set({ extraPercent })}
				/>
			</FormField>
		</div>
	);
}
