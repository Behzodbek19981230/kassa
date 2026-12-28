import { useState } from 'react';
import {
	Button,
	Checkbox,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { useDeleteVozvratOrderMutation } from '@/services/vozvrat/vozvrat.queries';
import { useCompanyQuery } from '@/services/company/company.queries';
import { useDeleteTelegramReceiptsMutation } from '@/services/telegram-receipt/telegram-receipt.queries';
import { toReceiptRef, type TelegramReceiptRow } from '@/services/telegram-receipt/telegram-receipt.types';
import type { VozvratOrderListItem } from '@/services/vozvrat/vozvrat.types';
import { getApiErrorMessage } from '@/lib/errors';

interface DeleteVozvratOrderModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: VozvratOrderListItem;
	/** The vozvrat's receipt in the client's Telegram chat, when the user may manage it. */
	receipt?: TelegramReceiptRow;
}

export default function DeleteVozvratOrderModal({ open, setOpen, item, receipt }: DeleteVozvratOrderModalProps) {
	const { notify } = useNotification();
	const deleteMutation = useDeleteVozvratOrderMutation();
	const deleteReceiptMutation = useDeleteTelegramReceiptsMutation();
	const [withReceipt, setWithReceipt] = useState(true);
	// With automatic sending on, the server takes the receipt out of the chat by itself.
	const { data: company } = useCompanyQuery(receipt?.can_delete ? item.company : null);
	const offerReceipt = Boolean(receipt?.can_delete) && !company?.is_vozvrat_sent_avto_telegram;

	const handleDelete = async () => {
		// Before the vozvrat itself: afterwards there is no receipt left to delete.
		if (receipt && offerReceipt && withReceipt) {
			try {
				await deleteReceiptMutation.mutateAsync({ items: [toReceiptRef(receipt)] });
			} catch (err) {
				notify({ title: "Vozvrat o'chirilmadi", text: getApiErrorMessage(err, "Chekni Telegramdan o'chirib bo'lmadi") });
				return;
			}
		}
		try {
			await deleteMutation.mutateAsync(item.id);
			notify({ title: "Vozvrat buyurtma o'chirildi" });
			setOpen(false);
		} catch (err){
			notify({ title: getApiErrorMessage(err, "O'chirishda xatolik yuz berdi") });
		}
	};

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>O'chirishni tasdiqlang</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p>"{item.client_detail?.fio ?? item.client}" mijozining vozvrat buyurtmasini o'chirmoqchimisiz?</p>
					{offerReceipt && (
						<Checkbox
							inline
							className='mt-3'
							label="Chekni mijozning Telegramidan ham o'chirish"
							checked={withReceipt}
							onCheckedChange={setWithReceipt}
						/>
					)}
				</ModalBody>
				<ModalFooter>
					<Button variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button variant='danger' onClick={handleDelete} loading={deleteReceiptMutation.isPending || deleteMutation.isPending}>
						O'chirish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
