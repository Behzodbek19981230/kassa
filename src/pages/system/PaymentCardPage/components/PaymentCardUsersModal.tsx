import { useState } from 'react';
import {
	Button,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	MultiCombobox,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { loadPaymentCardUserOptions } from '@/services/payment-card/payment-card.options';
import { useUpdatePaymentCardMutation } from '@/services/payment-card/payment-card.queries';
import { paymentCardLabel, type PaymentCard } from '@/services/payment-card/payment-card.types';
import { userFullName } from '@/services/user/user.types';

interface PaymentCardUsersModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: PaymentCard;
}

/** Picks the employees who may take payments on the card. */
export default function PaymentCardUsersModal({ open, setOpen, item }: PaymentCardUsersModalProps) {
	const { notify } = useNotification();
	const [users, setUsers] = useState(() => (item.users ?? []).map(String));
	const [error, setError] = useState('');
	const updateMutation = useUpdatePaymentCardMutation();
	const savedLabels = Object.fromEntries(
		(item.users_detail ?? []).map((user) => [String(user.id), userFullName(user)]),
	);

	async function handleSave() {
		setError('');
		try {
			await updateMutation.mutateAsync({ id: item.id, payload: { users: users.map(Number) } });
			notify({ title: 'Karta xodimlari saqlandi' });
			setOpen(false);
		} catch (err) {
			setError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-md' aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle>Xodim biriktirish: {paymentCardLabel(item)}</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormField label='Xodimlar' error={error} horizontal={false} className='mb-1'>
						<MultiCombobox
							value={users}
							onChange={setUsers}
							loadOptions={loadPaymentCardUserOptions}
							selectedLabels={savedLabels}
							placeholder='Xodimlarni tanlang'
						/>
					</FormField>
					<p>Karta faqat biriktirilgan xodimlarga chiqadi. Hech kim tanlanmasa, uni faqat super admin ko'radi.</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='success' loading={updateMutation.isPending} onClick={handleSave}>
						Saqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
