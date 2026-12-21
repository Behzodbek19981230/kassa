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
} from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { cn } from '@/lib/utils';
import DeleteReceiptsModal from '@/pages/TelegramReceiptsPage/components/DeleteReceiptsModal';
import ReceiptDetailDrawer from '@/pages/TelegramReceiptsPage/components/ReceiptDetailDrawer';
import { ReceiptStatusText } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import ResendReceiptsModal from '@/pages/TelegramReceiptsPage/components/ResendReceiptsModal';
import SendProgressModal from '@/pages/TelegramReceiptsPage/components/SendProgressModal';
import { useTelegramReceiptListQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_OPTIONS,
	RECEIPT_TYPE_SHORT_LABELS,
	receiptKey,
	type TelegramReceiptRow,
	type TelegramReceiptStatus,
	type TelegramReceiptSummary,
	type TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types';

const columnHelper = createColumnHelper<TelegramReceiptRow>();

const ALL = 'all';

const canResend = (row: TelegramReceiptRow) => row.status !== 'not_connected' && row.status !== 'queued';

interface StatCard {
	status: TelegramReceiptStatus | typeof ALL;
	label: string;
	hint: string;
	valueClass: string;
	value: (s: TelegramReceiptSummary) => number;
}

const STAT_CARDS: StatCard[] = [
	{ status: ALL, label: 'Jami cheklar', hint: 'Shu sanada', valueClass: 'text-ca-heading', value: (s) => s.total },
	{ status: 'sent', label: 'Yuborildi', hint: 'Mijoz chatiga tushgan', valueClass: 'text-ca-green', value: (s) => s.sent },
	{ status: 'failed', label: 'Xato', hint: 'Qayta yuborish mumkin', valueClass: 'text-ca-red', value: (s) => s.failed },
	{
		status: 'deleted',
		label: "O'chirilgan",
		hint: 'Mijoz chatidan olingan',
		valueClass: 'text-ca-heading',
		value: (s) => s.deleted,
	},
	{
		status: 'not_sent',
		label: 'Yuborilmagan',
		hint: 'Yuborish mumkin',
		valueClass: 'text-ca-heading',
		value: (s) => s.not_sent,
	},
	{
		status: 'not_connected',
		label: 'Botga ulanmagan',
		hint: "Yuborib bo'lmaydi",
		valueClass: 'text-ca-orange',
		value: (s) => s.not_connected,
	},
];

/** One day of "Telegram yuborishlar": every receipt of that day with its Telegram state. */
export default function DayReceipts({ date, onBack }: { date: string; onBack: () => void }) {
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedValue(search.trim());
	const [receiptType, setReceiptType] = useState<string>(ALL);
	const [status, setStatus] = useState<TelegramReceiptStatus | typeof ALL>(ALL);
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [selected, setSelected] = useState<Map<string, TelegramReceiptRow>>(new Map());

	const [drawerRow, setDrawerRow] = useState<TelegramReceiptRow | null>(null);
	const [resendItems, setResendItems] = useState<TelegramReceiptRow[] | null>(null);
	const [deleteItems, setDeleteItems] = useState<TelegramReceiptRow[] | null>(null);
	const [batchId, setBatchId] = useState<number | null>(null);

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptListQuery({
		date,
		search: debouncedSearch || undefined,
		receipt_type: receiptType === ALL ? undefined : (receiptType as TelegramReceiptType),
		status: status === ALL ? undefined : status,
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
	});
	const rows = useMemo(() => data?.results ?? [], [data]);
	const summary = data?.summary;

	// A ticked row keeps its latest data (status may change after a send or delete).
	const selectedRows = Array.from(selected.values()).map(
		(row) => rows.find((r) => receiptKey(r) === receiptKey(row)) ?? row,
	);
	const resendable = selectedRows.filter(canResend);
	const deletable = selectedRows.filter((r) => r.can_delete);

	const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
	const clearSelection = () => setSelected(new Map());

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
			cell: (info) => <span className='text-ca-heading'>{info.getValue()}</span>,
		}),
		columnHelper.accessor('number', {
			header: 'Chek',
			cell: ({ row }) => `${RECEIPT_TYPE_SHORT_LABELS[row.original.receipt_type]} № ${row.original.number}`,
		}),
		columnHelper.accessor('paid_amount', {
			header: "To'langan ($)",
			cell: (info) => `${formatNumber(info.getValue(), 2)} $`,
		}),
		columnHelper.accessor('remaining_debt', {
			header: 'Qolgan qarz ($)',
			cell: (info) => <span className='font-bold text-ca-red'>{formatNumber(info.getValue(), 2)} $</span>,
		}),
		columnHelper.accessor('status', {
			header: 'Holati',
			size: 220,
			cell: ({ row }) => <ReceiptStatusText status={row.original.status} error={row.original.error} />,
		}),
		columnHelper.accessor('sent_at', {
			header: 'Yuborilgan vaqt',
			size: 140,
			cell: (info) => formatDateTime(info.getValue()),
		}),
		columnHelper.accessor('sent_by_name', { header: 'Kim yubordi', cell: (info) => info.getValue() ?? '' }),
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
							<Button
								type='button'
								variant='info'
								size='icon'
								aria-label="Ko'rish"
								onClick={() => setDrawerRow(item)}
							>
								<FaEye />
							</Button>
						</Tooltip>
						<Tooltip content={item.status === 'not_sent' ? 'Yuborish' : 'Qayta yuborish'}>
							<Button
								type='button'
								variant='primary'
								size='icon'
								aria-label='Qayta yuborish'
								disabled={!canResend(item)}
								onClick={() => setResendItems([item])}
							>
								{item.status === 'not_connected' ? <FaPaperPlane /> : <FaRedo />}
							</Button>
						</Tooltip>
						<Tooltip content="Telegramdan o'chirish">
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
						<Button type='button' variant='inverse' size='xs' onClick={onBack}>
							<FaChevronLeft className='mr-1' /> Barcha sanalar
						</Button>
						<span>{formatDate(date)} cheklari</span>
					</span>
				}
				actions={
					<>
						<Button
							type='button'
							variant='white'
							size='sm'
							disabled={resendable.length === 0}
							onClick={() => setResendItems(resendable)}
						>
							<FaRedo className='mr-1.5' /> Qayta yuborish ({resendable.length})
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
				<div className='mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6'>
					{STAT_CARDS.map((card) => (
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
								{summary ? card.value(summary) : '—'}
							</p>
							<p className='text-[11px] text-ca-text'>{card.hint}</p>
						</button>
					))}
				</div>

				<div className='mb-4 flex flex-wrap items-end gap-2'>
					<div className='w-56'>
						<p className='mb-1 text-xs text-ca-heading'>Mijozni qidirish</p>
						<Input
							value={search}
							onChange={(e) => {
								setSearch(e.target.value);
								resetPage();
							}}
							placeholder='Ism'
						/>
					</div>
					<div className='w-48'>
						<p className='mb-1 text-xs text-ca-heading'>Chek turi</p>
						<Select
							value={receiptType}
							onValueChange={(v) => {
								setReceiptType(v);
								resetPage();
							}}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={ALL}>Barchasi</SelectItem>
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
					isLoading={isLoading || isFetching}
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
					onSent={(batch) => {
						clearSelection();
						setDrawerRow(null);
						setBatchId(batch.id);
					}}
				/>
			)}
			{deleteItems && (
				<DeleteReceiptsModal
					open
					setOpen={(open) => !open && setDeleteItems(null)}
					items={deleteItems}
					onDone={() => {
						clearSelection();
						setDrawerRow(null);
					}}
				/>
			)}
			{batchId != null && (
				<SendProgressModal open setOpen={(open) => !open && setBatchId(null)} batchId={batchId} />
			)}
		</>
	);
}
