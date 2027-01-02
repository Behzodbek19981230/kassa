import { useState } from 'react';
import {
	Button,
	Combobox,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { DualAmountField } from '@/pages/Logistics/components/DualAmountInput';
import { FormError } from '@/pages/Logistics/components/shared';
import { amountNumber, amountPayload, savedAmount } from '@/pages/Logistics/money';
import { percentError } from '@/pages/Logistics/CountPage/expenseRows';
import { EXPENSE_KIND_OPTIONS, loadActiveCompanyOptions } from '@/pages/Logistics/options';
import { useLogisticsActionMutation } from '@/services/logistics/logistics.queries';
import { logisticsService } from '@/services/logistics/logistics.service';
import type { DocumentExpense, ExpenseUpdatePayload } from '@/services/logistics/logistics.types';

interface EditExpenseModalProps {
	expense: DocumentExpense;
	/** The document is already received, so the change moves costs and debts. */
	isCounted: boolean;
	/** Dollars per 1 yuan, for an expense whose own rate can't be told from its amounts. */
	rate: number;
	/** A trip whose customs is counted per kg takes no other customs expense. */
	noCustoms?: boolean;
	onClose: () => void;
}

/** Changes a saved expense; only the changed fields are sent. */
export default function EditExpenseModal({ expense, isCounted, rate, noCustoms, onClose }: EditExpenseModalProps) {
	const { notify } = useNotification();
	const mutation = useLogisticsActionMutation();
	const isExtra = expense.kind === 'extra';
	const [initial] = useState(() => ({
		kind: expense.kind,
		company: String(expense.logistics_company ?? ''),
		amount: savedAmount(expense.amount_yuan, expense.amount_dollar),
		percent: expense.percent ? String(Number(expense.percent)) : '',
		note: expense.note ?? '',
	}));
	const [kind, setKind] = useState(initial.kind);
	const [company, setCompany] = useState(initial.company);
	const [amount, setAmount] = useState(initial.amount);
	const [percent, setPercent] = useState(initial.percent);
	const [note, setNote] = useState(initial.note);
	const [formError, setFormError] = useState('');

	const companyRequired = kind !== 'other';
	// The backend converts at the rate of the day the expense was written, so the other input shows that one.
	const ownRate = Number(expense.amount_dollar) / Number(expense.amount_yuan) || rate;

	function changes(): ExpenseUpdatePayload {
		const payload: ExpenseUpdatePayload = {};
		if (note.trim() !== initial.note) payload.note = note.trim();
		if (isExtra) {
			if (percent !== initial.percent) payload.percent = String(Number(percent) || 0);
			return payload;
		}
		if (kind !== initial.kind && kind !== 'extra') payload.kind = kind;
		if (company !== initial.company) payload.logistics_company = company ? Number(company) : null;
		const isSameAmount = amount.source === initial.amount.source && amount.value === initial.amount.value;
		if (!isSameAmount) Object.assign(payload, amountPayload('amount', amount));
		return payload;
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (isExtra) {
			if (!percent) return setFormError('Foizni kiriting');
			if (percentError(percent)) return setFormError(percentError(percent));
		} else {
			// A company that wasn't sent back with the expense stays as it is.
			const keepsCompany = company === initial.company && Boolean(expense.logistics_company_name);
			if (companyRequired && !company && !keepsCompany) return setFormError('Kimga ekanini tanlang');
			if (kind === 'other' && !note.trim()) return setFormError('Xarajat nomini kiriting');
			if (amountNumber(amount) <= 0) return setFormError('Narxini kiriting');
		}
		setFormError('');
		const payload = changes();
		if (Object.keys(payload).length === 0) return onClose();
		try {
			await mutation.mutateAsync(() => logisticsService.updateExpense(expense.id, payload));
			notify({ title: "Xarajat o'zgartirildi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Xarajatni o'zgartirishda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Xarajatni o'zgartirish: {expense.kind_display}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						{isCounted && (
							<p className='mb-3'>
								Asl narx va qarz qayta hisoblanadi. Sotilgan tovarga tushgan qismi Logistika tuzatishiga yoziladi.
							</p>
						)}
						<div className='grid gap-3 sm:grid-cols-2'>
							{isExtra ? (
								<FormField label='Foiz, %' required horizontal={false} className='mb-0 sm:col-span-2'>
									<PriceInput aria-label='Foiz' value={percent} onChange={setPercent} />
								</FormField>
							) : (
								<>
									<FormField label='Turi' required horizontal={false} className='mb-0'>
										<Combobox
											value={kind}
											onChange={(value) => value && setKind(value as DocumentExpense['kind'])}
											options={EXPENSE_KIND_OPTIONS.filter((option) => !noCustoms || option.value !== 'customs')}
										/>
									</FormField>
									<FormField label='Kimga' required={companyRequired} horizontal={false} className='mb-0'>
										<Combobox
											value={company}
											selectedLabel={company === initial.company ? (expense.logistics_company_name ?? '') : undefined}
											placeholder={company ? undefined : (expense.logistics_company_name ?? undefined)}
											onChange={setCompany}
											loadOptions={loadActiveCompanyOptions}
											clearable={!companyRequired}
										/>
									</FormField>
									<div className='sm:col-span-2'>
										<DualAmountField label='Narxi' required amount={amount} onChange={setAmount} rate={ownRate} />
									</div>
								</>
							)}
							<FormField
								label={kind === 'other' ? 'Xarajat nomi' : 'Izoh'}
								required={kind === 'other'}
								horizontal={false}
								className='mb-0 sm:col-span-2'
							>
								<Input value={note} onChange={(e) => setNote(e.target.value)} />
							</FormField>
						</div>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={mutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
