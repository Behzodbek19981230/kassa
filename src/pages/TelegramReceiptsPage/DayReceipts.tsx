import { createColumnHelper, type PaginationState } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { FaChevronLeft, FaExclamationTriangle, FaEye, FaInfoCircle, FaPaperPlane, FaRedo, FaTrash } from 'react-icons/fa';
import {
	Button,
	Checkbox,
	DataTable,
	Input,
	Panel,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Tooltip,
	useNotification,
} from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { cn } from '@/lib/utils';
import ClientFilter from '@/pages/TelegramReceiptsPage/components/ClientFilter';
import DeleteReceiptsModal from '@/pages/TelegramReceiptsPage/components/DeleteReceiptsModal';
import JobProgressModal from '@/pages/TelegramReceiptsPage/components/JobProgressModal';
import { skippedBlockers, skippedSummary } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import ReceiptDetailDrawer from '@/pages/TelegramReceiptsPage/components/ReceiptDetailDrawer';
import {
	ReceiptStateText,
	ReceiptTypeNumber,
	sendActionLabel,
} from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { SendErrorModal } from '@/pages/TelegramReceiptsPage/components/ReceiptBlockers';
import ResendReceiptsModal from '@/pages/TelegramReceiptsPage/components/ResendReceiptsModal';
import { ALL_DAYS } from '@/pages/TelegramReceiptsPage/utils';
import {
	useSendTelegramReceiptsMutation,
	useTelegramReceiptListQuery,
} from '@/services/telegram-receipt/telegram-receipt.queries';
import { telegramReceiptService } from '@/services/telegram-receipt/telegram-receipt.service';
import {
	RECEIPT_TYPE_OPTIONS,
	receiptKey,
	type TelegramReceiptCounts,
	type TelegramReceiptBlocker,
	type TelegramReceiptJobResponse,
	type TelegramReceiptRow,
	type TelegramReceiptState,
	type TelegramReceiptTypeFilter,
} from '@/services/telegram-receipt/telegram-receipt.types';

const columnHelper = createColumnHelper<TelegramReceiptRow>();

const ALL = 'all';

interface StatCard {
	status: TelegramReceiptState | typeof ALL;
	label: string;
	hint: string;
	valueClass: string;
	value: (c: TelegramReceiptCounts) => number;
}

const STAT_CARDS: StatCard[] = [
	{ status: ALL, label: 'Jami cheklar', hint: 'Shu sanada', valueClass: 'text-ca-heading', value: (c) => c.total },
	{
		status: 'sent',
		label: 'Yuborildi',
		hint: 'Mijoz chatiga tushgan',
		valueClass: 'text-[#22c55e]',
		value: (c) => c.sent,
	},
	{ status: 'failed', label: 'Xato', hint: 'Qayta yuborish mumkin', valueClass: 'text-[#f87171]', value: (c) => c.failed },
	{
		status: 'deleted',
		label: "O'chirilgan",
		hint: 'Mijoz chatidan olingan',
		valueClass: 'text-ca-heading',
		value: (c) => c.deleted,
	},
	{
		status: 'not_sent',
		label: 'Yuborilmagan',
		hint: 'Yuborish mumkin',
		valueClass: 'text-ca-heading',
		value: (c) => c.not_sent,
	},
	{
		status: 'not_connected',
		label: 'Botga ulanmagan',
		hint: "Yuborib bo'lmaydi",
		valueClass: 'text-[#f59e0b]',
		value: (c) => c.not_connected,
	},
];

/** Shown only when the backend counts waiting receipts. */
const WAITING_CARD: StatCard = {
	status: 'waiting',
	label: 'Kutilmoqda',
	hint: "Tayyor bo'lgach o'zi ketadi",
	valueClass: 'text-[#a78bfa]',
	value: (c) => c.waiting ?? 0,
};

/** The backend's largest page. */
const MAX_LIMIT = 1000;

interface DayReceiptsProps {
	/** Left out: the client's receipts of every day. */
	date?: string;
	client?: number;
	onClientChange: (client?: number) => void;
	onBack: () => void;
}

/** One day (or one client) of "Mijoz telegramiga yuborishlar": every receipt with its Telegram state. */
export default function DayReceipts({ date, client, onClientChange, onBack }: DayReceiptsProps) {
	const { notify } = useNotification();
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedValue(search.trim());
	const [receiptType, setReceiptType] = useState<TelegramReceiptTypeFilter>('all');
	const [status, setStatus] = useState<TelegramReceiptState | typeof ALL>(ALL);
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [selected, setSelected] = useState<Map<string, TelegramReceiptRow>>(new Map());

	const [drawerRow, setDrawerRow] = useState<TelegramReceiptRow | null>(null);
	const [resendItems, setResendItems] = useState<TelegramReceiptRow[] | null>(null);
	const [deleteItems, setDeleteItems] = useState<TelegramReceiptRow[] | null>(null);
	const [jobId, setJobId] = useState<number | null>(null);
	const [jobBlockers, setJobBlockers] = useState<TelegramReceiptBlocker[]>([]);
	/** Why "Yuborilmaganlarni yuborish" sent nothing. */
	const [sendError, setSendError] = useState<unknown>(null);
	const [loadingNotSent, setLoadingNotSent] = useState(false);

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptListQuery({
		date,
		client,
		type: receiptType,
		status: status === ALL ? undefined : status,
		search: debouncedSearch || undefined,
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
	});
	const sendMutation = useSendTelegramReceiptsMutation();

	const rows = useMemo(() => data?.results ?? [], [data]);
	const counts = data?.counts;
	const statCards = counts?.waiting === undefined ? STAT_CARDS : [...STAT_CARDS, WAITING_CARD];
	const dayNotSent = data?.day_not_sent ?? 0;

	// A ticked row shows its latest data when it is on the page (its state may have changed since).
	const selectedRows = Array.from(selected.values()).map(
		(row) => rows.find((r) => receiptKey(r) === receiptKey(row)) ?? row,
	);
	const sendable = selectedRows.filter((r) => r.can_send);
	const deletable = selectedRows.filter((r) => r.can_delete);

	const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

	function startJob(response: TelegramReceiptJobResponse) {
		setSelected(new Map());
		setDrawerRow(null);
		setJobId(response.job.id);
		setJobBlockers(skippedBlockers(response.skipped));
	}

	function toggleRow(row: TelegramReceiptRow, checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			if (checked) next.set(receiptKey(row), row);
			else next.delete(receiptKey(row));
			return next;
		});
	}

	const allPageSelected = rows.length > 0 && rows.every((r) => selected.has(receiptKey(r)));
	function togglePage(checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			rows.forEach((r) => (checked ? next.set(receiptKey(r), r) : next.delete(receiptKey(r))));
			return next;
		});
	}

	/**
	 * "Yuborilmaganlarni yuborish": every not-sent receipt of the day (only the picked client's, if any), whatever the
	 * other filters. Without a day the API takes only a list of receipts, so they are listed for the user to confirm.
	 */
	async function sendAllNotSent() {
		if (!date) {
			setLoadingNotSent(true);
			try {
				const list = await telegramReceiptService.list({ client, type: 'all', status: 'not_sent', limit: MAX_LIMIT });
				const items = list.results.filter((r) => r.can_send);
				if (items.length > 0) setResendItems(items);
				else notify({ title: 'Yuboriladigan chek topilmadi' });
			} catch (err) {
				notify({ title: getApiErrorMessage(err, "Cheklarni yuklab bo'lmadi") });
			} finally {
				setLoadingNotSent(false);
			}
			return;
		}
		try {
			const response = await sendMutation.mutateAsync({ all: true, date, client, statuses: ['not_sent'] });
			const skipped = skippedSummary(response.skipped);
			if (skipped) notify({ title: `${response.job.total} ta chek navbatga qo'yildi`, text: `O'tkazib yuborildi: ${skipped}` });
			startJob(response);
		} catch (err) {
			setSendError(err);
		}
	}

	const columns = [
		columnHelper.display({
			id: 'select',
			size: 36,
			enableHiding: false,
			header: () => <Checkbox inline checked={allPageSelected} onCheckedChange={togglePage} />,
			cell: ({ row }) => (
				<Checkbox
					inline
					checked={selected.has(receiptKey(row.original))}
					onCheckedChange={(v) => toggleRow(row.original, v)}
				/>
			),
		}),
		columnHelper.accessor('client_name', {
			header: 'Mijoz',
			cell: ({ row }) => (
				<div>
					<div className='text-ca-heading'>{row.original.client_name}</div>
					{row.original.client_phone && <div className='text-[11px]'>{row.original.client_phone}</div>}
				</div>
			),
		}),
		columnHelper.accessor('id', {
			header: 'Chek',
			cell: ({ row }) => <ReceiptTypeNumber receipt={row.original} />,
		}),
		...(date
			? []
			: [
					columnHelper.accessor('datetime', {
						header: 'Chek sanasi',
						size: 140,
						cell: (info) => formatDateTime(info.getValue()),
					}),
				]),
		columnHelper.accessor('paid', {
			header: "To'langan ($)",
			cell: ({ row }) => (
				<>
					{formatNumber(row.original.paid, 2)} $
					{row.original.type === 'vozvrat' && <div className='text-[11px]'>Qaytarilgan pul</div>}
				</>
			),
		}),
		columnHelper.accessor('remaining_debt', {
			header: 'Qolgan qarz ($)',
			cell: (info) => <span className='font-bold text-ca-red'>{formatNumber(info.getValue(), 2)} $</span>,
		}),
		columnHelper.accessor('state', {
			header: 'Holati',
			size: 240,
			cell: ({ row }) => <ReceiptStateText row={row.original} />,
		}),
		columnHelper.accessor('sent_at', {
			header: 'Yuborilgan vaqt',
			size: 140,
			cell: (info) => formatDateTime(info.getValue()),
		}),
		columnHelper.accessor('sent_by', { header: 'Kim yubordi', cell: (info) => info.getValue() ?? '' }),
		columnHelper.accessor('attempts', { header: 'Urinish', size: 80 }),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			size: 120,
			cell: ({ row }) => {
				const item = row.original;
				return (
					<div className='flex justify-end gap-1'>
						<Tooltip content="Ko'rish">
							<Button type='button' variant='info' size='icon' aria-label="Ko'rish" onClick={() => setDrawerRow(item)}>
								<FaEye />
							</Button>
						</Tooltip>
						<Tooltip
							content={
								item.can_send
									? sendActionLabel(item.state)
									: item.cannot_send_reason || "Yuborib bo'lmaydi"
							}
						>
							<span>
								<Button
									type='button'
									variant='primary'
									size='icon'
									aria-label={sendActionLabel(item.state)}
									disabled={!item.can_send}
									onClick={() => setResendItems([item])}
								>
									{['not_sent', 'not_connected', 'waiting'].includes(item.state) ? <FaPaperPlane /> : <FaRedo />}
								</Button>
							</span>
						</Tooltip>
						<Tooltip content="Telegramdan o'chirish">
							<span>
								<Button
									type='button'
									variant='danger'
									size='icon'
									aria-label="Telegramdan o'chirish"
									disabled={!item.can_delete}
									onClick={() => setDeleteItems([item])}
								>
									<FaTrash />
								</Button>
							</span>
						</Tooltip>
					</div>
				);
			},
		}),
	];

	return (
		<>
			<Panel
				title={
					<span className='flex items-center gap-3'>
						<Button type='button' variant='warning' size='sm' className='font-semibold' onClick={onBack}>
							<FaChevronLeft className='mr-1.5' /> Barcha sanalar
						</Button>
						<span>{date ? `${formatDate(date)} cheklari` : 'Mijozning barcha cheklari'}</span>
					</span>
				}
				actions={
					<>
						{dayNotSent > 0 && (
							<Button
								type='button'
								variant='white'
								size='sm'
								loading={sendMutation.isPending || loadingNotSent}
								onClick={sendAllNotSent}
							>
								<FaPaperPlane className='mr-1.5' /> Yuborilmaganlarni yuborish ({dayNotSent})
							</Button>
						)}
						<Button
							type='button'
							variant='white'
							size='sm'
							disabled={sendable.length === 0}
							onClick={() => setResendItems(sendable)}
						>
							<FaRedo className='mr-1.5' /> Qayta yuborish ({sendable.length})
						</Button>
						<Button
							type='button'
							variant='danger'
							size='sm'
							disabled={deletable.length === 0}
							onClick={() => setDeleteItems(deletable)}
						>
							<FaTrash className='mr-1.5' /> Telegramdan o'chirish ({deletable.length})
						</Button>
					</>
				}
				className='mb-0'
			>
				<div
					className={cn(
						'mb-4 grid grid-cols-2 gap-3 md:grid-cols-3',
						statCards.length > 6 ? 'xl:grid-cols-7' : 'xl:grid-cols-6',
					)}
				>
					{statCards.map((card) => (
						<button
							key={card.status}
							type='button'
							onClick={() => {
								setStatus(card.status);
								resetPage();
							}}
							className={cn(
								'cursor-pointer rounded-[3px] border bg-ca-silver-light p-3 text-left transition-colors hover:border-ca-primary',
								status === card.status ? 'border-ca-primary' : 'border-ca-border',
							)}
						>
							<p className='text-xs text-ca-heading'>{card.label}</p>
							<p className={cn('my-1 text-2xl font-bold', card.valueClass)}>
								{counts ? card.value(counts) : '—'}
							</p>
							<p className='text-[11px] text-ca-text'>{card.status === ALL && !date ? 'Butun tarix' : card.hint}</p>
						</button>
					))}
				</div>
				{counts && (counts.queued > 0 || counts.deleting > 0) && (
					<p className='mb-3 text-xs text-ca-text'>
						Jarayonda: {counts.queued > 0 && `${counts.queued} ta navbatda`}
						{counts.queued > 0 && counts.deleting > 0 && ', '}
						{counts.deleting > 0 && `${counts.deleting} ta o'chirilmoqda`}
					</p>
				)}

				<div className='mb-4 flex flex-wrap items-end gap-2'>
					<ClientFilter client={client} onChange={onClientChange} />
					<div className='w-64'>
						<p className='mb-1 text-xs text-ca-heading'>Qidirish</p>
						<Input
							value={search}
							onChange={(e) => {
								setSearch(e.target.value);
								resetPage();
							}}
							placeholder='Ism, telefon yoki chek raqami'
						/>
					</div>
					<div className='w-48'>
						<p className='mb-1 text-xs text-ca-heading'>Chek turi</p>
						<Select
							value={receiptType}
							onValueChange={(v) => {
								setReceiptType(v as TelegramReceiptTypeFilter);
								resetPage();
							}}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value='all'>Barchasi</SelectItem>
								{RECEIPT_TYPE_OPTIONS.map((o) => (
									<SelectItem key={o.value} value={o.value}>
										{o.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				</div>

				<DataTable
					columns={columns}
					data={rows}
					manualPagination
					pageCount={data?.pagination.lastPage ?? -1}
					totalRows={data?.pagination.total}
					pagination={pagination}
					onPaginationChange={setPagination}
					enablePagination
					enableSorting={false}
					enableGlobalFilter={false}
					enableColumnVisibility
					columnVisibilityKey='telegram-receipts-day'
					enableStriping
					isLoading={isLoading || (isFetching && !data)}
					emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
					emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>

				<p className='mt-3 flex items-center gap-1.5 text-[11px] text-ca-text'>
					<FaInfoCircle /> Telegram botga xabar o'qilganini bildirmaydi. "Yuborildi" xabar mijoz chatiga
					tushganini anglatadi. Xabarni yuborilganidan keyin 48 soat ichida o'chirish mumkin.
				</p>
			</Panel>

			{drawerRow && (
				<ReceiptDetailDrawer
					open
					setOpen={(open) => !open && setDrawerRow(null)}
					row={drawerRow}
					onResend={(row) => setResendItems([row])}
					onDelete={(row) => setDeleteItems([row])}
				/>
			)}
			{resendItems && (
				<ResendReceiptsModal
					open
					setOpen={(open) => !open && setResendItems(null)}
					items={resendItems}
					onSent={startJob}
				/>
			)}
			{deleteItems && (
				<DeleteReceiptsModal
					open
					setOpen={(open) => !open && setDeleteItems(null)}
					items={deleteItems}
					onStarted={startJob}
				/>
			)}
			{jobId != null && (
				<JobProgressModal
					open
					setOpen={(open) => !open && setJobId(null)}
					jobId={jobId}
					date={date ?? ALL_DAYS}
					client={client}
					blockers={jobBlockers}
				/>
			)}
			{sendError != null && <SendErrorModal error={sendError} onClose={() => setSendError(null)} />}
		</>
	);
}
