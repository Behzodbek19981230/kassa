import DiscountValue from '@/components/DiscountValue';
import { createColumnHelper, type PaginationState } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaCheck, FaEdit, FaExclamationTriangle, FaFilePdf, FaPaperPlane, FaTrash } from 'react-icons/fa';
import {
	Button,
	buttonProps,
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	DataTable,
	DatePicker,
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
import OpenDialogButton from '@/components/OpenDialogButton';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage, getApiErrorMessageAsync } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { clientService } from '@/services/client/client.service';
import { debtRepaymentService } from '@/services/debt-repayment/debt-repayment.service';
import { useDebtRepaymentGroupedListQuery } from '@/services/debt-repayment/debt-repayment.queries';
import type { DebtRepayment, DebtRepaymentGroupedItem } from '@/services/debt-repayment/debt-repayment.types';
import DebtRepaymentDraftDeleteModal from '@/pages/settings/DebtRepaymentPage/components/DebtRepaymentDraftDeleteModal';
import DebtRepaymentFormModal from '@/pages/settings/DebtRepaymentPage/components/DebtRepaymentFormModal';
import DebtRepaymentReadConfirmModal from '@/pages/settings/DebtRepaymentPage/components/DebtRepaymentReadConfirmModal';
import SendReceiptsButton from '@/pages/TelegramReceiptsPage/components/SendReceiptsButton';
import { ReceiptStatusCell } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useSendReceiptNow } from '@/pages/TelegramReceiptsPage/components/useSendReceiptNow';
import { useTelegramReceiptStatusesQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import { RECEIPT_STATE_OPTIONS, type TelegramReceiptState } from '@/services/telegram-receipt/telegram-receipt.types';

type GroupedDebtRepaymentRow = DebtRepaymentGroupedItem & {
	_dateLabel: string;
	_groupId: number;
};

const columnHelper = createColumnHelper<GroupedDebtRepaymentRow>();

interface FilterState {
	client: string;
	startDate: string;
	endDate: string;
	search: string;
	/** Telegram state of the payment receipt ('' = all). */
	telegram: string;
}

const emptyFilters: FilterState = { client: '', startDate: '', endDate: '', search: '', telegram: '' };

const ALL_TELEGRAM = 'all';

/** The grouped listing endpoint returns a lighter shape than `/debt-repayment/{id}/` — this
 * fills in the few fields the edit/delete modals need before they refetch the full record. */
function toDebtRepayment(item: DebtRepaymentGroupedItem): DebtRepayment {
	return {
		id: item.id,
		company: item.company,
		client: item.client,
		client_detail: { fio: item.client_name } as DebtRepayment['client_detail'],
		created_by: item.created_by,
		summa: item.all_summ_dollar,
		text: item.text,
		date: item.date,
		sum_som: item.sum_som,
		summ_dollar: item.summ_dollar,
		summ_cart: item.summ_cart,
		sum_transfers: item.sum_transfers,
		total_debt: item.total_debt,
		exchange_rate: item.exchange_rate,
		discount_amount: item.discount_amount,
		discount_som: item.discount_som,
		all_summ_dollar: item.all_summ_dollar,
		total_debt_old: item.total_debt_old,
		is_delete: 0,
		cr_date_time: item.datetime,
		is_worker: null,
		zdacha_sum: item.zdacha_sum,
		zdacha_dollar: item.zdacha_dollar,
	};
}

export default function DebtRepaymentPage() {
	const { canWrite } = useCurrentCompany();
	const { canEditRecord, canDeleteRecord, canReviewDebtRepayment, canSendTelegramReceipts } = usePermissions();
	// Everyone can view the list (the server sends each role its own payments); confirming is Super Admin + Admin.
	const canReview = canWrite && canReviewDebtRepayment;
	const { notify } = useNotification();
	const { sendNow, dialogs: sendNowDialogs } = useSendReceiptNow();
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	// A link to one payment ("Ochish" on what holds a Telegram receipt back): its day and client, and the row to mark.
	const [searchParams] = useSearchParams();
	const [linkedFilters] = useState<FilterState>(() => {
		const day = searchParams.get('payment_date') ?? '';
		return { ...emptyFilters, client: searchParams.get('payment_client') ?? '', startDate: day, endDate: day };
	});
	const linkedPayment = Number(searchParams.get('payment')) || null;
	const [draftFilters, setDraftFilters] = useState<FilterState>(linkedFilters);
	const [appliedFilters, setAppliedFilters] = useState<FilterState>(linkedFilters);
	const [printingId, setPrintingId] = useState<number | null>(null);

	const hasAppliedFilters = Object.values(appliedFilters).some(Boolean);

	const { data, isLoading, isFetching, isError, error, refetch } = useDebtRepaymentGroupedListQuery({
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		client: appliedFilters.client ? Number(appliedFilters.client) : undefined,
		start_date: appliedFilters.startDate || undefined,
		end_date: appliedFilters.endDate || undefined,
		search: appliedFilters.search || undefined,
		telegram_status:
			canSendTelegramReceipts && appliedFilters.telegram
				? (appliedFilters.telegram as TelegramReceiptState)
				: undefined,
	});

	const paginationMeta = data?.pagination;

	const results: GroupedDebtRepaymentRow[] = useMemo(
		() =>
			(data?.results.groups ?? []).flatMap((group, groupIndex) =>
				group.items.map((item) => ({
					...item,
					_dateLabel: group.date_label,
					_groupId: groupIndex,
				})),
			),
		[data],
	);

	// The list response has no Telegram state: it is fetched for the payments on this page.
	const paymentIds = useMemo(() => results.map((r) => r.id), [results]);
	const { data: telegramById, isLoading: telegramLoading } = useTelegramReceiptStatusesQuery(
		'debt',
		paymentIds,
		canSendTelegramReceipts,
	);

	const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await clientService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	function handleSearch() {
		setAppliedFilters(draftFilters);
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}

	function handleClear() {
		setDraftFilters(emptyFilters);
		setAppliedFilters(emptyFilters);
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}

	async function handlePrint(item: GroupedDebtRepaymentRow) {
		if (!item.print_url) return;
		const tab = openPendingTab();
		setPrintingId(item.id);
		try {
			const blob = await debtRepaymentService.printByUrl(item.print_url);
			loadBlobIntoTab(blob, tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
		} finally {
			setPrintingId(null);
		}
	}

	const columns = [
		columnHelper.display({
			id: 'sana',
			header: 'Sana',
			size: 100,
			cell: ({ row }) => <span className='font-semibold text-ca-theme'>{row.original._dateLabel}</span>,
			meta: {
				rowSpanGroupKey: (row) => row._groupId,
			},
		}),
		columnHelper.accessor('client_name', {
			header: 'Mijoz',
			cell: (info) => (
				<div>
					<div>{info.getValue()}</div>
					{info.row.original.client_phone && (
						<div className='text-[11px] text-ca-text'>{info.row.original.client_phone}</div>
					)}
				</div>
			),
		}),
		columnHelper.accessor('paid_amount', {
			header: "To'langan ($)",
			size: 120,
			cell: (info) => formatNumber(info.getValue(), 2),
		}),
		columnHelper.accessor('discount_amount', {
			header: 'Chegirma',
			size: 120,
			cell: (info) => <DiscountValue item={info.row.original} />,
		}),
		columnHelper.display({
			id: 'zdacha',
			header: 'Qaytim',
			size: 150,
			cell: ({ row }) =>
				`${formatNumber(row.original.zdacha_sum)} so'm / ${formatNumber(row.original.zdacha_dollar, 2)} $`,
		}),
		columnHelper.accessor('total_debt_old', {
			header: 'Eski qarz ($)',
			size: 120,
			cell: (info) => formatNumber(info.getValue(), 2),
		}),
		columnHelper.accessor('total_debt', {
			header: 'Qolgan qarz ($)',
			size: 130,
			cell: (info) => {
				const value = Number(info.getValue()) || 0;
				return (
					<span className={value > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
						{formatNumber(value, 2)}
					</span>
				);
			},
		}),
		columnHelper.accessor('created_by_name', { header: 'Kim qabul qildi', size: 150 }),
		columnHelper.accessor('text', { header: 'Izoh' }),
		...(canSendTelegramReceipts
			? [
					columnHelper.display({
						id: 'telegram',
						header: 'Telegram',
						size: 140,
						cell: ({ row }) => (
							<ReceiptStatusCell row={telegramById?.get(row.original.id)} loading={telegramLoading} />
						),
					}),
				]
			: []),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			size: 220,
			cell: ({ row }) => {
				const item = row.original;
				const receipt = canSendTelegramReceipts ? telegramById?.get(item.id) : undefined;
				const record = { created_by: item.created_by, created_time: item.created_time ?? item.datetime };
				const canEditPayment = canWrite && canEditRecord(record);
				const canDeletePayment = canWrite && canDeleteRecord(record);
				return (
					<div className='flex items-center justify-end gap-1'>
						{receipt?.state === 'waiting' && receipt.can_send && canWrite && (
							<Tooltip content='Hozir yuborish'>
								<Button
									type='button'
									variant='primary'
									size='icon'
									aria-label='Hozir yuborish'
									onClick={() => sendNow(receipt)}
								>
									<FaPaperPlane />
								</Button>
							</Tooltip>
						)}
						{canReview && !item.is_read && (
							<OpenDialogButton
								element={(props) => <Button {...props} />}
								elementProps={{
									...buttonProps(<FaCheck />, 'success', 'icon'),
									title: 'Tasdiqlash',
									'aria-label': 'Tasdiqlash',
								}}
								dialog={DebtRepaymentReadConfirmModal}
								dialogProps={{ id: item.id, clientName: item.client_name }}
							/>
						)}
						<Button
							type='button'
							variant='default'
							size='icon'
							aria-label='PDF'
							disabled={printingId === item.id || !item.print_url}
							onClick={() => handlePrint(item)}
						>
							<FaFilePdf />
						</Button>
						{canEditPayment && (
							<OpenDialogButton
								element={(props) => <Button {...props} />}
								elementProps={{
									...buttonProps(<FaEdit />, 'warning', 'icon'),
									'aria-label': 'Tahrirlash',
								}}
								dialog={DebtRepaymentFormModal}
								dialogProps={{ item: toDebtRepayment(item) }}
							/>
						)}
						{canDeletePayment && (
							<OpenDialogButton
								element={(props) => <Button {...props} />}
								elementProps={{
									...buttonProps(<FaTrash />, 'danger', 'icon'),
									'aria-label': "O'chirish",
								}}
								dialog={DebtRepaymentDraftDeleteModal}
								dialogProps={{ id: item.id, clientName: item.client_name }}
							/>
						)}
					</div>
				);
			},
		}),
	];

	return (
		<>

			<Panel
				title="Ro'yxat"
				actions={canSendTelegramReceipts && <SendReceiptsButton defaultType='debt' />}
				onReload={() => refetch()}
			>
				<div className='mb-4 flex flex-wrap items-end gap-2'>
					<div className='w-40'>
						<DatePicker
							value={draftFilters.startDate}
							onChange={(v) => setDraftFilters((f) => ({ ...f, startDate: v }))}
							placeholder='Boshlanish sana'
						/>
					</div>
					<div className='w-40'>
						<DatePicker
							value={draftFilters.endDate}
							onChange={(v) => setDraftFilters((f) => ({ ...f, endDate: v }))}
							placeholder='Tugash sana'
						/>
					</div>
					<div className='w-48'>
						<Combobox
							clearable
							value={draftFilters.client}
							selectedLabel={results.find((r) => String(r.client) === draftFilters.client)?.client_name}
							onChange={(v) => setDraftFilters((f) => ({ ...f, client: v }))}
							loadOptions={loadClientOptions}
							placeholder='Mijoz tanlang'
							searchPlaceholder='Qidirish...'
						/>
					</div>
					<div className='w-56'>
						<Input
							value={draftFilters.search}
							onChange={(e) => setDraftFilters((f) => ({ ...f, search: e.target.value }))}
							placeholder="FIO yoki telefon bo'yicha qidirish"
						/>
					</div>
					{canSendTelegramReceipts && (
						<div className='w-44'>
							<Select
								value={draftFilters.telegram || ALL_TELEGRAM}
								onValueChange={(v) =>
									setDraftFilters((f) => ({ ...f, telegram: v === ALL_TELEGRAM ? '' : v }))
								}
							>
								<SelectTrigger>
									<SelectValue placeholder='Telegram' />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={ALL_TELEGRAM}>Telegram: barchasi</SelectItem>
									{RECEIPT_STATE_OPTIONS.map((o) => (
										<SelectItem key={o.value} value={o.value}>
											{o.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					)}
					<Button type='button' variant='info' size='sm' onClick={handleSearch}>
						Qidirish
					</Button>
					<Button type='button' variant='white' size='sm' disabled={!hasAppliedFilters} onClick={handleClear}>
						Tozalash
					</Button>
				</div>

				<DataTable
					columns={columns}
					data={results}
					manualPagination
					pageCount={paginationMeta?.lastPage ?? -1}
					totalRows={paginationMeta?.total}
					pagination={pagination}
					onPaginationChange={setPagination}
					enablePagination
					enableSorting={false}
					enableGlobalFilter={false}
					enableColumnFilters={false}
					enableColumnVisibility
					columnVisibilityKey='debt-repayments'
					getRowClassName={(row) => (row.id === linkedPayment ? 'bg-ca-orange/10' : undefined)}
					enableStriping
					isLoading={isLoading || isFetching}
					emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
					emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>
			</Panel>
			{sendNowDialogs}
		</>
	);
}
