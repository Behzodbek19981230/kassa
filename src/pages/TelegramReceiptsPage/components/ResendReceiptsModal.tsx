import { useState } from 'react';
import { FaExclamationTriangle, FaPaperPlane, FaRedo } from 'react-icons/fa';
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
import { skippedSummary } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import { SendErrorNotice } from '@/pages/TelegramReceiptsPage/components/ReceiptBlockers';
import ReceiptPreview from '@/pages/TelegramReceiptsPage/components/ReceiptPreview';
import { receiptStateLabels, WAITING_SEND_WARNING } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useSendTelegramReceiptsMutation } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	receiptKey,
	receiptLabel,
	toReceiptRef,
	type TelegramReceiptJobResponse,
	type TelegramReceiptRow,
} from '@/services/telegram-receipt/telegram-receipt.types';

interface ResendReceiptsModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	items: TelegramReceiptRow[];
	/** Shows what the client will receive (for a single receipt). */
	withPreview?: boolean;
	onSent: (response: TelegramReceiptJobResponse) => void;
}

/** "Qayta yuborish" (or the first send, or "Hozir yuborish" of a waiting receipt): the receipt is rebuilt from current data and sent. */
export default function ResendReceiptsModal({
	open,
	setOpen,
	items,
	withPreview = false,
	onSent,
}: ResendReceiptsModalProps) {
	const { notify } = useNotification();
	const [replacePrevious, setReplacePrevious] = useState(true);
	const sendMutation = useSendTelegramReceiptsMutation();
	const hasSent = items.some((i) => i.state === 'sent');
	const hasWaiting = items.some((i) => i.state === 'waiting');
	const isResend = items.some((i) => i.state !== 'not_sent' && i.state !== 'waiting');
	let actionLabel = 'Yuborish';
	if (isResend) actionLabel = 'Qayta yuborish';
	else if (items.every((i) => i.state === 'waiting')) actionLabel = 'Hozir yuborish';
	// No answer from Telegram last time: the receipt may already be in the chat.
	const toCheck = items.filter((i) => i.state === 'failed' && i.needs_check);

	async function handleConfirm() {
		try {
			const response = await sendMutation.mutateAsync({
				// The user picked these on purpose, so already sent ones go out again too.
				items: items.map((i) => ({ ...toReceiptRef(i), ...(i.state === 'sent' ? { resend: true } : {}) })),
				replace_previous: replacePrevious,
			});
			const skipped = skippedSummary(response.skipped);
			if (skipped) notify({ title: `${response.job.total} ta chek navbatga qo'yildi`, text: `O'tkazib yuborildi: ${skipped}` });
			setOpen(false);
			onSent(response);
		} catch {
			// Shown in this window by SendErrorNotice.
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[480px]'>
				<ModalHeader className='bg-ca-primary text-white'>
					<ModalTitle className='flex items-center gap-2 text-white'>
						{isResend ? <FaRedo /> : <FaPaperPlane />} {actionLabel}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					{sendMutation.isError && <SendErrorNotice error={sendMutation.error} />}
					<p className='mb-2 text-sm text-ca-heading'>
						{items.length} ta chek {isResend ? 'qayta ' : ''}yuborilsinmi?
					</p>
					<div className='mb-3 max-h-60 overflow-y-auto rounded-[3px] border border-ca-border'>
						{items.map((item) => (
							<div
								key={receiptKey(item)}
								className='flex justify-between gap-3 border-b border-ca-border px-3 py-2 last:border-b-0'
							>
								<span className='font-semibold text-ca-heading'>{item.client_name}</span>
								<span>
									{receiptLabel(item)}, {receiptStateLabels.get(item.state) ?? item.state}
								</span>
							</div>
						))}
					</div>
					{withPreview && items.length === 1 && (
						<div className='mb-3 max-h-[45vh] overflow-y-auto'>
							<ReceiptPreview receipt={toReceiptRef(items[0])} />
						</div>
					)}
					{hasWaiting && (
						<p className='mb-3 flex items-center gap-1.5 font-semibold text-[#f59e0b]'>
							<FaExclamationTriangle className='shrink-0' /> {WAITING_SEND_WARNING}
						</p>
					)}
					{toCheck.length > 0 && (
						<div className='mb-3 rounded-[3px] border border-[#f87171]/50 bg-[#f87171]/10 p-2.5'>
							<p className='mb-1 flex items-center gap-1.5 font-semibold text-[#f87171]'>
								<FaExclamationTriangle /> Telegram javob bermagan: chek mijozga yetgan bo'lishi mumkin
							</p>
							{toCheck.map((item) => (
								<p key={receiptKey(item)}>
									{item.client_name}, {receiptLabel(item)}: {item.error || 'javob kelmadi'}
								</p>
							))}
						</div>
					)}
					{hasSent && (
						<div className='mb-3'>
							<Checkbox
								inline
								label="Avvalgi xabarni o'chirib yuborish"
								checked={replacePrevious}
								onCheckedChange={setReplacePrevious}
							/>
							<p className='mt-0.5 pl-6 text-[11px] text-ca-text'>
								Mijoz chatida bitta, eng yangi chek qoladi. 48 soatdan eski xabar o'chmaydi.
							</p>
						</div>
					)}
					<p>
						Chek rasmi hozirgi ma'lumot bilan qaytadan tayyorlanadi. Yozuv tahrirlangan bo'lsa, mijoz yangi
						summani ko'radi.
					</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='primary' loading={sendMutation.isPending} onClick={handleConfirm}>
						<FaPaperPlane className='mr-1.5' /> {actionLabel}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
