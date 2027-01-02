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
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { generateId } from '@/lib/utils';
import { DualAmountField } from '@/pages/Logistics/components/DualAmountInput';
import { FormError } from '@/pages/Logistics/components/shared';
import { amountNumber, amountPayload, EMPTY_AMOUNT } from '@/pages/Logistics/money';
import { EXPENSE_KIND_OPTIONS, loadActiveCompanyOptions } from '@/pages/Logistics/options';
import { type LogisticsDocumentKind, useAddExpenseMutation } from '@/services/logistics/logistics.queries';
import type { ExpensePayload } from '@/services/logistics/logistics.types';

interface ExpenseModalProps {
	kind: LogisticsDocumentKind;
	id: number;
	number: string;
	/** Today's, dollars per 1 yuan. */
	rate: number;
	/** A trip whose customs is counted per kg takes no other customs expense. */
	noCustoms?: boolean;
	onClose: () => void;
}

/** "+ Xarajat qo'shish": an expense that turned up after the document was saved. It changes the goods' cost. */
export default function ExpenseModal({ kind, id, number, rate, noCustoms, onClose }: ExpenseModalProps) {
	const { notify } = useNotification();
	const mutation = useAddExpenseMutation(kind);
	const [requestKey] = useState(generateId);
	const [expenseKind, setExpenseKind] = useState<ExpensePayload['kind']>('transport');
	const [company, setCompany] = useState('');
	const [amount, setAmount] = useState(EMPTY_AMOUNT);
	const [note, setNote] = useState('');
	const [formError, setFormError] = useState('');

	const companyRequired = expenseKind !== 'other';

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (companyRequired && !company) return setFormError('Kimga ekanini tanlang');
		if (expenseKind === 'other' && !note.trim()) return setFormError('Xarajat nomini kiriting');
		if (amountNumber(amount) <= 0) return setFormError('Narxini kiriting');
		setFormError('');
		try {
			await mutation.mutateAsync({
				id,
				payload: {
					kind: expenseKind,
					...(company && { logistics_company: Number(company) }),
					...amountPayload('amount', amount),
					note: note.trim(),
					request_key: requestKey,
				},
			});
			notify({ title: "Xarajat qo'shildi, tannarx yangilandi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Xarajat qo'shishda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Xarajat qo'shish: {number}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid gap-3 sm:grid-cols-2'>
							<FormField label='Turi' required horizontal={false} className='mb-0'>
								<Combobox
									value={expenseKind}
									onChange={(value) => value && setExpenseKind(value as ExpensePayload['kind'])}
									options={EXPENSE_KIND_OPTIONS.filter((option) => !noCustoms || option.value !== 'customs')}
								/>
							</FormField>
							<FormField label='Kimga' required={companyRequired} horizontal={false} className='mb-0'>
								<Combobox
									value={company}
									onChange={setCompany}
									loadOptions={loadActiveCompanyOptions}
									clearable={!companyRequired}
								/>
								{!companyRequired && !company && (
									<p className='mt-1 text-[11px]'>Firma tanlanmasa, hech kimga qarz yozilmaydi</p>
								)}
							</FormField>
							<div className='sm:col-span-2'>
								<DualAmountField label='Narxi' required amount={amount} onChange={setAmount} rate={rate} />
							</div>
							<FormField
								label={expenseKind === 'other' ? 'Xarajat nomi' : 'Izoh'}
								required={expenseKind === 'other'}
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
