import { createColumnHelper } from '@tanstack/react-table';
import { useState } from 'react';
import { FaCalendarAlt, FaExclamationTriangle, FaEye, FaListUl } from 'react-icons/fa';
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
import ClientFilter from '@/pages/TelegramReceiptsPage/components/ClientFilter';
import { ALL_DAYS } from '@/pages/TelegramReceiptsPage/utils';
import { todayTashkent } from '@/pages/TwoStageImport/utils';
import { useTelegramReceiptDatesQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_OPTIONS,
	type TelegramReceiptDate,
	type TelegramReceiptTypeFilter,
} from '@/services/telegram-receipt/telegram-receipt.types';

const columnHelper = createColumnHelper<TelegramReceiptDate>();

/** The backend accepts at most this many days at once. */
const MAX_RANGE_DAYS = 93;

/** "2026-12-21" shifted by `days` days. */
function shiftDay(isoDay: string, days: number) {
	const d = new Date(`${isoDay}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string) {
	return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
}

const count = (value: number, className: string) => (
	<span className={value > 0 ? className : 'text-ca-text'}>{value}</span>
);

interface DaysListProps {
	/** Only this client's receipts. */
	client?: number;
	onClientChange: (client?: number) => void;
	/** Called with a day, or with `ALL_DAYS` for all receipts of the picked client. */
	onOpenDay: (date: string) => void;
}

/** "Mijoz telegramiga yuborishlar": one row per day that has receipts, with how they went. */
export default function DaysList({ client, onClientChange, onOpenDay }: DaysListProps) {
	const today = todayTashkent();
	// The backend's own defaults: the last 31 days, or the whole history of a picked client.
	const [startDate, setStartDate] = useState(client ? '' : shiftDay(today, -30));
	const [endDate, setEndDate] = useState(client ? '' : today);
	const [receiptType, setReceiptType] = useState<TelegramReceiptTypeFilter>('all');

	const rangeTooLong = !client && !!startDate && !!endDate && daysBetween(startDate, endDate) > MAX_RANGE_DAYS;

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptDatesQuery({
		start_date: startDate || undefined,
		end_date: endDate || undefined,
		client,
		type: receiptType,
	});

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
		columnHelper.accessor('orders', { header: 'Buyurtma cheklari' }),
		columnHelper.accessor('debts', { header: "Qarz to'lovi cheklari" }),
		columnHelper.accessor('vozvrats', { header: 'Vozvrat cheklari', cell: (info) => info.getValue() ?? 0 }),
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
						<span className='w-6 font-semibold text-[#22c55e]'>{sent}</span>
						<span className='h-1 w-20 overflow-hidden rounded-full bg-ca-muted-2'>
							<span
								className='block h-full rounded-full bg-[#22c55e]'
								style={{ width: `${total > 0 ? Math.min(100, (sent / total) * 100) : 0}%` }}
							/>
						</span>
					</span>
				);
			},
		}),
		columnHelper.accessor('failed', {
			header: 'Xato',
			cell: (info) => count(info.getValue(), 'font-bold text-[#f87171]'),
		}),
		columnHelper.accessor('deleted', { header: "O'chirilgan" }),
		columnHelper.accessor('not_sent', { header: 'Yuborilmagan' }),
		columnHelper.accessor('not_connected', {
			header: 'Botga ulanmagan',
			cell: (info) => count(info.getValue(), 'text-[#f59e0b]'),
		}),
		columnHelper.accessor('last_sent_at', {
			header: 'Oxirgi yuborish',
			size: 140,
			cell: (info) => formatDateTime(info.getValue(), 'Hali yuborilmagan'),
		}),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			size: 150,
			cell: ({ row }) => (
				<Button type='button' variant='primary' size='xs' onClick={() => onOpenDay(row.original.date)}>
					<FaEye className='mr-1' /> {client ? "Cheklarni ko'rish" : "Mijozlarni ko'rish"}
				</Button>
			),
		}),
	];

	return (
		<Panel title='Mijoz telegramiga yuborishlar' className='mb-0'>
			<div className='mb-4 flex flex-wrap items-end gap-2'>
				<ClientFilter client={client} onChange={onClientChange} />
				<div className='w-40'>
					<p className='mb-1 text-xs text-ca-heading'>Sana (dan)</p>
					<DatePicker value={startDate} onChange={setStartDate} placeholder='Sana (dan)' />
				</div>
				<div className='w-40'>
					<p className='mb-1 text-xs text-ca-heading'>Sana (gacha)</p>
					<DatePicker value={endDate} onChange={setEndDate} placeholder='Sana (gacha)' />
				</div>
				<div className='w-48'>
					<p className='mb-1 text-xs text-ca-heading'>Chek turi</p>
					<Select value={receiptType} onValueChange={(v) => setReceiptType(v as TelegramReceiptTypeFilter)}>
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
				{client && (
					<Button type='button' variant='primary' onClick={() => onOpenDay(ALL_DAYS)}>
						<FaListUl className='mr-1.5' /> Mijozning barcha cheklari
					</Button>
				)}
				{rangeTooLong && (
					<p className='pb-2 text-xs text-[#f87171]'>Oraliq ko'pi bilan {MAX_RANGE_DAYS} kun bo'lishi mumkin</p>
				)}
			</div>

			<DataTable
				columns={columns}
				data={data?.results ?? []}
				enablePagination
				enableSorting={false}
				enableGlobalFilter={false}
				enableColumnVisibility
				columnVisibilityKey='telegram-receipt-days'
				enableStriping
				isLoading={isLoading || isFetching}
				emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : client ? "Bu mijozda chek yo'q" : "Bu oraliqda chek yo'q"}
				emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
			/>
		</Panel>
	);
}
