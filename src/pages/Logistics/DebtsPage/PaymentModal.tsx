import { useState } from 'react';
import {
	Button,
	DatePicker,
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
import { todayTashkent } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { generateId } from '@/lib/utils';
import { DualAmountField } from '@/pages/Logistics/components/DualAmountInput';
import { FormError } from '@/pages/Logistics/components/shared';
import { amountNumber, amountPayload, formatDollar, formatYuan, savedAmount } from '@/pages/Logistics/money';
import { useCreateLogisticsPaymentMutation } from '@/services/logistics/logistics.queries';
import type { LogisticsDebtAccount } from '@/services/logistics/logistics.types';

interface PaymentModalProps {
	account: LogisticsDebtAccount;
	/** Today's rate, dollars per 1 yuan. */
	rate: number;
	onClose: () => void;
}

export default function PaymentModal({ account, rate, onClose }: PaymentModalProps) {
	const { notify } = useNotification();
	const mutation = useCreateLogisticsPaymentMutation();
	const [requestKey] = useState(generateId);
	const debt = account.balance_sum;
	// Starts with the whole debt, as in the design.
	const [amount, setAmount] = useState(() => savedAmount(debt.yuan, debt.dollar));
	const [date, setDate] = useState(todayTashkent);
	const [note, setNote] = useState('');
	const [formError, setFormError] = useState('');

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (amountNumber(amount) <= 0) return setFormError('Summani kiriting');
		if (!date) return setFormError('Sanani tanlang');
		setFormError('');
		try {
			await mutation.mutateAsync({
				account: account.id,
				...amountPayload('amount', amount),
				date,
				note: note.trim(),
				request_key: requestKey,
			});
			notify({ title: "To'lov saqlandi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "To'lovda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>To'lov: {account.party_name}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='mb-3 rounded border border-ca-theme/30 bg-ca-theme/5 px-4 py-2 text-center text-sm font-semibold text-ca-theme'>
							Qoldiq qarz: {formatYuan(debt.yuan)}
							<span className='ml-1.5 text-xs font-normal text-ca-text'>({formatDollar(debt.dollar)})</span>
						</div>
						<div className='grid gap-3 sm:grid-cols-2'>
							<div className='sm:col-span-2'>
								<DualAmountField label='Summa' required autoFocus amount={amount} onChange={setAmount} rate={rate} />
							</div>
							<FormField label='Sana' required horizontal={false} className='mb-0'>
								<DatePicker value={date} onChange={setDate} />
							</FormField>
							<FormField label='Izoh' htmlFor='payment-note' horizontal={false} className='mb-0'>
								<Input id='payment-note' value={note} onChange={(e) => setNote(e.target.value)} />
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
