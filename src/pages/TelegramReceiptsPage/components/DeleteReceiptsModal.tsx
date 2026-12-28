import { FaTrash } from 'react-icons/fa';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { skippedSummary } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import { useDeleteTelegramReceiptsMutation } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	receiptKey,
	receiptLabel,
	toReceiptRef,
	type TelegramReceiptJobResponse,
	type TelegramReceiptRow,
} from '@/services/telegram-receipt/telegram-receipt.types';

interface DeleteReceiptsModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	items: TelegramReceiptRow[];
	/** Called with the delete job once the backend has queued it. */
	onStarted: (response: TelegramReceiptJobResponse) => void;
}

/** "Telegramdan o'chirish": removes sent receipts from the clients' chats (the records themselves stay). */
export default function DeleteReceiptsModal({ open, setOpen, items, onStarted }: DeleteReceiptsModalProps) {
	const { notify } = useNotification();
	const deleteMutation = useDeleteTelegramReceiptsMutation();

	async function handleConfirm() {
		try {
			const response = await deleteMutation.mutateAsync({ items: items.map(toReceiptRef) });
			const skipped = skippedSummary(response.skipped);
			if (skipped) notify({ title: `${response.job.total} ta chek o'chirilmoqda`, text: `O'tkazib yuborildi: ${skipped}` });
			setOpen(false);
			onStarted(response);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "O'chirib bo'lmadi") });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[480px]'>
				<ModalHeader className='bg-ca-red text-white'>
					<ModalTitle className='flex items-center gap-2 text-white'>
						<FaTrash /> Telegramdan o'chirish
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-2 text-sm text-ca-heading'>{items.length} ta chek mijoz chatidan o'chirilsinmi?</p>
					<div className='mb-3 max-h-60 overflow-y-auto rounded-[3px] border border-ca-border'>
						{items.map((item) => (
							<div
								key={receiptKey(item)}
								className='flex justify-between gap-3 border-b border-ca-border px-3 py-2 last:border-b-0'
							>
								<span className='font-semibold text-ca-heading'>{item.client_name}</span>
								<span>
									{receiptLabel(item)}
									{item.sent_at && `, ${formatDateTime(item.sent_at)}`}
								</span>
							</div>
						))}
					</div>
					<p>
						Xabar mijozning Telegramidan yo'qoladi. Tizimdagi buyurtma, qarz to'lovi yoki vozvrat o'zgarmaydi,
						chekni keyin qayta yuborish mumkin.
					</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='danger' loading={deleteMutation.isPending} onClick={handleConfirm}>
						O'chirish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
