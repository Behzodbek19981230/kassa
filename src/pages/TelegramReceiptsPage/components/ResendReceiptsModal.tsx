import { useState } from 'react';
import { FaPaperPlane, FaRedo } from 'react-icons/fa';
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
import { getApiErrorMessage } from '@/lib/errors';
import { receiptStatusLabels } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useSendTelegramReceiptsMutation } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_SHORT_LABELS,
	receiptKey,
	type TelegramReceiptBatch,
	type TelegramReceiptRow,
} from '@/services/telegram-receipt/telegram-receipt.types';

interface ResendReceiptsModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	items: TelegramReceiptRow[];
	onSent: (batch: TelegramReceiptBatch) => void;
}

/** "Qayta yuborish": the receipt is rebuilt from current data and sent again. */
export default function ResendReceiptsModal({ open, setOpen, items, onSent }: ResendReceiptsModalProps) {
	const { notify } = useNotification();
	const [deletePrevious, setDeletePrevious] = useState(true);
	const sendMutation = useSendTelegramReceiptsMutation();
	const hasPrevious = items.some((i) => i.status === 'sent');

	async function handleConfirm() {
		try {
			const batch = await sendMutation.mutateAsync({
				items: items.map((i) => ({ receipt_type: i.receipt_type, object_id: i.object_id })),
				delete_previous: hasPrevious && deletePrevious,
			});
			setOpen(false);
			onSent(batch);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "Qayta yuborib bo'lmadi") });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[480px]'>
				<ModalHeader className='bg-ca-primary text-white'>
					<ModalTitle className='flex items-center gap-2 text-white'>
						<FaRedo /> Qayta yuborish
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-2 text-sm text-ca-heading'>{items.length} ta chek qayta yuborilsinmi?</p>
					<div className='mb-3 max-h-60 overflow-y-auto rounded-[3px] border border-ca-border'>
						{items.map((item) => (
							<div
								key={receiptKey(item)}
								className='flex justify-between gap-3 border-b border-ca-border px-3 py-2 last:border-b-0'
							>
								<span className='font-semibold text-ca-heading'>{item.client_name}</span>
								<span>
									{RECEIPT_TYPE_SHORT_LABELS[item.receipt_type]} № {item.number},{' '}
									{receiptStatusLabels.get(item.status) ?? item.status}
								</span>
							</div>
						))}
					</div>
					{hasPrevious && (
						<div className='mb-3'>
							<Checkbox
								inline
								label="Avvalgi xabarni o'chirib yuborish"
								checked={deletePrevious}
								onCheckedChange={setDeletePrevious}
							/>
							<p className='mt-0.5 pl-6 text-[11px] text-ca-text'>
								Mijoz chatida bitta, eng yangi chek qoladi. 48 soatdan eski xabar o'chmaydi.
							</p>
						</div>
					)}
					<p>
						Chek rasmi hozirgi ma'lumot bilan qaytadan tayyorlanadi. Buyurtma tahrirlangan bo'lsa, mijoz yangi
						summani ko'radi.
					</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='primary' loading={sendMutation.isPending} onClick={handleConfirm}>
						<FaPaperPlane className='mr-1.5' /> Qayta yuborish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
