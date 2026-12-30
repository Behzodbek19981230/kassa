import { FaPaperPlane, FaStop, FaTrash } from 'react-icons/fa';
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
import ReceiptBlockers from '@/pages/TelegramReceiptsPage/components/ReceiptBlockers';
import { JobItemStatusText } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import {
	useStopTelegramReceiptJobMutation,
	useTelegramReceiptJobQuery,
} from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	receiptKey,
	receiptLabel,
	type TelegramReceiptBlocker,
	type TelegramReceiptJobItemStatus,
} from '@/services/telegram-receipt/telegram-receipt.types';

/** The "Mijoz telegramiga yuborishlar" tab, on the given day and client when known. */
export function telegramReceiptsPath(date?: string | null, client?: number) {
	const params = new URLSearchParams({ tab: 'telegram' });
	if (date) params.set('tg_date', date);
	if (client) params.set('tg_client', String(client));
	return `/customer-order-history?${params.toString()}`;
}

// Problems first, then finished, then the ones still waiting.
const ITEM_ORDER: Record<TelegramReceiptJobItemStatus, number> = {
	failed: 0,
	unknown: 1,
	sending: 2,
	deleting: 3,
	sent: 4,
	deleted: 5,
	queued: 6,
	cancelled: 7,
};

interface JobProgressModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	jobId: number;
	/** The receipts' day, for "Yuborilganlarni ko'rish". */
	date?: string | null;
	/** The client whose receipts are being viewed, so that "Yuborilganlarni ko'rish" stays on them. */
	client?: number;
	/** Records to approve before the receipts left out of this job can go. */
	blockers?: TelegramReceiptBlocker[];
}

/** Live progress of a send or delete job. Closing it does not stop the job. */
export default function JobProgressModal({ open, setOpen, jobId, date, client, blockers = [] }: JobProgressModalProps) {
	const navigate = useNavigate();
	const { notify } = useNotification();
	const { data } = useTelegramReceiptJobQuery(jobId);
	const stopMutation = useStopTelegramReceiptJobMutation();

	const job = data?.job;
	const isDelete = job?.action === 'delete';
	const isRunning = !job || job.status === 'running';
	const total = job?.total ?? 0;
	const processed = total - (job?.queued ?? 0);
	const items = [...(data?.results ?? [])].sort((a, b) => ITEM_ORDER[a.status] - ITEM_ORDER[b.status]);
	const hiddenCount = (data?.pagination.total ?? 0) - items.length;

	const title = isDelete
		? isRunning
			? "Cheklar o'chirilmoqda"
			: "Cheklar o'chirildi"
		: isRunning
			? 'Cheklar yuborilmoqda'
			: 'Cheklar yuborildi';

	async function handleStop() {
		try {
			await stopMutation.mutateAsync(jobId);
			notify({ title: "To'xtatildi", text: "Ayni damda ketayotgan cheklar tugaydi, qolganlari bekor bo'ladi." });
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "To'xtatib bo'lmadi") });
		}
	}

	function handleShow() {
		setOpen(false);
		navigate(telegramReceiptsPath(date, client));
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[700px]'>
				<ModalHeader className={isDelete ? 'bg-ca-red text-white' : 'bg-ca-primary text-white'}>
					<ModalTitle className='flex items-center gap-2 text-white'>
						{isDelete ? <FaTrash /> : <FaPaperPlane />} {title}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					{blockers.length > 0 && (
						<ReceiptBlockers
							blockers={blockers}
							doneText="Tasdiqlandi. O'tkazib yuborilgan cheklar navbati bilan o'zi ketadi."
						/>
					)}
					<div className='mb-2 flex flex-wrap items-baseline gap-x-5 gap-y-1'>
						<span className='text-2xl font-bold text-ca-heading'>
							{processed} / {total}
						</span>
						<span>
							{isDelete ? "O'chirildi" : 'Yuborildi'}: <b className='text-[#22c55e]'>{job?.done ?? 0}</b>
						</span>
						<span>
							Xato: <b className='text-[#f87171]'>{job?.failed ?? 0}</b>
						</span>
						<span>
							Navbatda: <b className='text-ca-heading'>{job?.queued ?? 0}</b>
						</span>
						{!!job?.cancelled && (
							<span>
								Bekor qilindi: <b className='text-ca-heading'>{job.cancelled}</b>
							</span>
						)}
						{job?.status === 'stopped' && <span className='font-semibold text-[#f59e0b]'>To'xtatildi</span>}
					</div>
					<Progress value={total > 0 ? (processed / total) * 100 : 0} className='mb-3' />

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
								{!data ? (
									<TableRow>
										<TableCell colSpan={3} className='text-center'>
											Yuklanmoqda...
										</TableCell>
									</TableRow>
								) : (
									items.map((item) => (
										<TableRow key={receiptKey(item)}>
											<TableCell className='text-ca-heading'>{item.client_name}</TableCell>
											<TableCell>{receiptLabel(item)}</TableCell>
											<TableCell>
												<JobItemStatusText status={item.status} error={item.error} />
											</TableCell>
										</TableRow>
									))
								)}
							</TableBody>
						</Table>
					</div>
					{hiddenCount > 0 && <p className='mt-1 text-[11px] text-ca-text'>Yana {hiddenCount} ta chek</p>}
					<p className='mt-2 text-[11px] text-ca-text'>
						Oynani yopsangiz ham jarayon davom etadi. Natija "Mijoz telegramiga yuborishlar" bo'limida saqlanadi.
					</p>
				</ModalBody>
				<ModalFooter>
					{isRunning ? (
						<Button type='button' variant='danger' loading={stopMutation.isPending} onClick={handleStop}>
							<FaStop className='mr-1.5' /> To'xtatish
						</Button>
					) : (
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Yopish
						</Button>
					)}
					<Button type='button' variant='primary' onClick={handleShow}>
						{isDelete ? "Cheklarni ko'rish" : "Yuborilganlarni ko'rish"}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
