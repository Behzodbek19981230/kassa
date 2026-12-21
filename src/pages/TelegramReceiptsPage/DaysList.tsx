import { createColumnHelper, type PaginationState } from '@tanstack/react-table';
import { useState } from 'react';
import { FaCalendarAlt, FaExclamationTriangle, FaEye } from 'react-icons/fa';
import {
	Button,
	DataTable,
	DatePicker,
	Panel,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { todayTashkent } from '@/pages/TwoStageImport/utils';
import { useTelegramReceiptDaysQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_OPTIONS,
	type TelegramReceiptDay,
	type TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types';

const columnHelper = createColumnHelper<TelegramReceiptDay>();

const ALL = 'all';

/** "2026-12-21" minus `days` days, as "2026-12-15". */
function shiftDay(isoDay: string, days: number) {
	const d = new Date(`${isoDay}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() - days);
	return d.toISOString().slice(0, 10);
}

const count = (value: number, className: string) => (
	<span className={value > 0 ? className : 'text-ca-text'}>{value}</span>
);

/** "Telegram yuborishlar": one row per day with how its receipts went. */
export default function DaysList({ onOpenDay }: { onOpenDay: (date: string) => void }) {
	const today = todayTashkent();
	const [startDate, setStartDate] = useState(shiftDay(today, 6));
	const [endDate, setEndDate] = useState(today);
	const [receiptType, setReceiptType] = useState<string>(ALL);
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptDaysQuery({
		start_date: startDate || undefined,
		end_date: endDate || undefined,
		receipt_type: receiptType === ALL ? undefined : (receiptType as TelegramReceiptType),
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
	});

	const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

	const columns = [
		columnHelper.accessor('date', {
			header: 'Sana',
			size: 120,
			cell: (info) => (
				<button
					type='button'
					className='flex cursor-pointer items-center gap-1.5 font-bold text-ca-primary hover:underline'
					onClick={() => onOpenDay(info.getValue())}
				>
					<FaCalendarAlt /> {formatDate(info.getValue())}
				</button>
			),
		}),
		columnHelper.accessor('order_count', { header: 'Buyurtma cheklari' }),
		columnHelper.accessor('debt_repayment_count', { header: "Qarz to'lovi cheklari" }),
		columnHelper.accessor('total', {
			header: 'Jami cheklar',
			cell: (info) => <span className='font-bold text-ca-heading'>{info.getValue()}</span>,
		}),
		columnHelper.accessor('sent', {
			header: 'Yuborildi',
			size: 160,
			cell: ({ row }) => {
				const { sent, total } = row.original;
				return (
					<span className='flex items-center gap-3'>
						<span className='w-6 font-semibold text-ca-green'>{sent}</span>
						<span className='h-1 w-20 overflow-hidden rounded-full bg-ca-muted-2'>
							<span
								className='block h-full rounded-full bg-ca-green'
								style={{ width: `${total > 0 ? Math.min(100, (sent / total) * 100) : 0}%` }}
							/>
						</span>
					</span>
				);
			},
		}),
		columnHelper.accessor('failed', {
			header: 'Xato',
			cell: (info) => count(info.getValue(), 'font-bold text-ca-red'),
		}),
		columnHelper.accessor('deleted', { header: "O'chirilgan" }),
		columnHelper.accessor('not_sent', { header: 'Yuborilmagan' }),
		columnHelper.accessor('not_connected', {
			header: 'Botga ulanmagan',
			cell: (info) => count(info.getValue(), 'text-ca-orange'),
		}),
		columnHelper.accessor('last_sent_at', {
			header: 'Oxirgi yuborish',
			size: 140,
			cell: (info) => formatDateTime(info.getValue(), '—'),
		}),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			size: 150,
			cell: ({ row }) => (
				<Button type='button' variant='primary' size='xs' onClick={() => onOpenDay(row.original.date)}>
					<FaEye className='mr-1' /> Mijozlarni ko'rish
				</Button>
			),
		}),
	];

	return (
		<Panel title='Telegram yuborishlar' className='mb-0'>
			<div className='mb-4 flex flex-wrap items-end gap-2'>
				<div className='w-40'>
					<p className='mb-1 text-xs text-ca-heading'>Sana (dan)</p>
					<DatePicker
						value={startDate}
						onChange={(v) => {
							setStartDate(v);
							resetPage();
						}}
						placeholder='Sana (dan)'
					/>
				</div>
				<div className='w-40'>
					<p className='mb-1 text-xs text-ca-heading'>Sana (gacha)</p>
					<DatePicker
						value={endDate}
						onChange={(v) => {
							setEndDate(v);
							resetPage();
						}}
						placeholder='Sana (gacha)'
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
				data={data?.results ?? []}
				manualPagination
				pageCount={data?.pagination.lastPage ?? -1}
				totalRows={data?.pagination.total}
				pagination={pagination}
				onPaginationChange={setPagination}
				enablePagination
				enableSorting={false}
				enableGlobalFilter={false}
				enableColumnVisibility
				columnVisibilityKey='telegram-receipt-days'
				enableStriping
				isLoading={isLoading || isFetching}
				emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
				emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
			/>
		</Panel>
	);
}
