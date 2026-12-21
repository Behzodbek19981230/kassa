import { FaPaperPlane, FaStop } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Progress,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { ReceiptStatusText } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import {
	useCancelTelegramReceiptBatchMutation,
	useTelegramReceiptBatchQuery,
} from '@/services/telegram-receipt/telegram-receipt.queries';
import { RECEIPT_TYPE_SHORT_LABELS, receiptKey } from '@/services/telegram-receipt/telegram-receipt.types';

/** Where "Yuborilganlarni ko'rish" leads: the "Telegram yuborishlar" tab, on the batch's day when known. */
export function telegramReceiptsPath(date?: string | null) {
	const params = new URLSearchParams({ tab: 'telegram' });
	if (date) params.set('tg_date', date);
	return `/customer-order-history?${params.toString()}`;
}

interface SendProgressModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	batchId: number;
}

/** Live progress of a send batch. Closing it does not stop the sending. */
export default function SendProgressModal({ open, setOpen, batchId }: SendProgressModalProps) {
	const navigate = useNavigate();
	const { notify } = useNotification();
	const { data: batch } = useTelegramReceiptBatchQuery(batchId);
	const cancelMutation = useCancelTelegramReceiptBatchMutation();

	const total = batch?.total ?? 0;
	const processed = (batch?.sent_count ?? 0) + (batch?.failed_count ?? 0);
	const isProcessing = batch?.status === 'processing';
	// Failed receipts first, then the sent ones, then the queue, as in the design.
	const order = { failed: 0, sent: 1, deleted: 2, not_connected: 3, not_sent: 4, queued: 5 } as const;
	const items = [...(batch?.items ?? [])].sort((a, b) => order[a.status] - order[b.status]);

	async function handleCancel() {
		try {
			await cancelMutation.mutateAsync(batchId);
			notify({ title: "Yuborish to'xtatildi" });
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "To'xtatib bo'lmadi") });
		}
	}

	function handleShowSent() {
		setOpen(false);
		navigate(telegramReceiptsPath(batch?.date));
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[700px]'>
				<ModalHeader className='bg-ca-primary text-white'>
					<ModalTitle className='flex items-center gap-2 text-white'>
						<FaPaperPlane /> {isProcessing || !batch ? 'Cheklar yuborilmoqda' : 'Cheklar yuborildi'}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<div className='mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1'>
						<span className='text-2xl font-bold text-ca-heading'>
							{processed} / {total}
						</span>
						<span>
							Yuborildi: <b className='text-ca-green'>{batch?.sent_count ?? 0}</b>
						</span>
						<span>
							Xato: <b className='text-ca-red'>{batch?.failed_count ?? 0}</b>
						</span>
						<span>
							Navbatda: <b className='text-ca-heading'>{batch?.queued_count ?? 0}</b>
						</span>
						{batch?.status === 'cancelled' && <span className='font-semibold text-ca-orange'>To'xtatildi</span>}
					</div>
					<Progress value={total > 0 ? (processed / total) * 100 : 0} variant='default' className='mb-3' />

					<div className='max-h-[50vh] overflow-y-auto rounded-[3px] border border-ca-border'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Mijoz</TableHead>
									<TableHead>Chek</TableHead>
									<TableHead>Holati</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{!batch ? (
									<TableRow>
										<TableCell colSpan={3} className='text-center'>
											Yuklanmoqda...
										</TableCell>
									</TableRow>
								) : (
									items.map((item) => (
										<TableRow key={receiptKey(item)}>
											<TableCell className='text-ca-heading'>{item.client_name}</TableCell>
											<TableCell>
												{RECEIPT_TYPE_SHORT_LABELS[item.receipt_type]} № {item.number}
											</TableCell>
											<TableCell>
												<ReceiptStatusText status={item.status} error={item.error} />
											</TableCell>
										</TableRow>
									))
								)}
							</TableBody>
						</Table>
					</div>
					<p className='mt-2 text-[11px] text-ca-text'>
						Oynani yopsangiz ham yuborish davom etadi. Natija "Telegram yuborishlar" bo'limida saqlanadi.
					</p>
				</ModalBody>
				<ModalFooter>
					{isProcessing ? (
						<Button type='button' variant='danger' loading={cancelMutation.isPending} onClick={handleCancel}>
							<FaStop className='mr-1.5' /> To'xtatish
						</Button>
					) : (
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Yopish
						</Button>
					)}
					<Button type='button' variant='primary' onClick={handleShowSent}>
						Yuborilganlarni ko'rish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
