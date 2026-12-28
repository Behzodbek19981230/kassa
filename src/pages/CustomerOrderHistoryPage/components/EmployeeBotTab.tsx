import { useEffect, useState } from 'react';
import { FaExpand, FaPaperPlane, FaTrash } from 'react-icons/fa';
import {
	Button,
	Combobox,
	DatePicker,
	Input,
	Pagination,
	Panel,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { usePdfOpener } from '@/pages/kassa/hooks';
import {
	useOrderBotActionMutation,
	useOrderBotMessagesQuery,
} from '@/services/order-account-history/order-account-history.queries';
import { orderAccountHistoryService } from '@/services/order-account-history/order-account-history.service';
import type {
	OrderBotMessage,
	OrderBotMessageState,
} from '@/services/order-account-history/order-account-history.types';

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 400;

const STATE_CLASS: Record<OrderBotMessageState, string> = {
	sent: 'text-ca-green',
	failed: 'text-ca-red',
	skipped: 'text-ca-orange',
	queued: 'text-ca-text',
	deleting: 'text-ca-text',
	deleted: 'text-ca-text',
	cancelled: 'text-ca-text',
};

const EMPTY_FILTERS = { dateFrom: '', dateTo: '', employee: '', state: '', search: '' };

/** Rows of one day under a single date cell; the server sends the newest first. */
function groupByDay(rows: OrderBotMessage[]) {
	const groups: { day: string; rows: OrderBotMessage[] }[] = [];
	for (const row of rows) {
		const day = formatDate(row.created_time);
		const last = groups.at(-1);
		if (last?.day === day) last.rows.push(row);
		else groups.push({ day, rows: [row] });
	}
	return groups;
}

/** Order pictures sent to the sklad or the store employees through the Telegram bot, with resend and delete. */
export default function EmployeeBotTab({ isSklad }: { isSklad: boolean }) {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const pdf = usePdfOpener();
	const [page, setPage] = useState(1);
	const [filters, setFilters] = useState(EMPTY_FILTERS);
	// What is typed; it becomes the `search` filter after a pause.
	const [searchText, setSearchText] = useState('');

	function updateFilters(changes: Partial<typeof EMPTY_FILTERS>) {
		setFilters((prev) => ({ ...prev, ...changes }));
		setPage(1);
	}

	useEffect(() => {
		const search = searchText.trim();
		if (search === filters.search) return;
		const timer = setTimeout(() => {
			setFilters((prev) => ({ ...prev, search }));
			setPage(1);
		}, SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [searchText, filters.search]);

	const { data, isLoading, isError, error, isPlaceholderData, refetch } = useOrderBotMessagesQuery({
		is_sklad: isSklad,
		page,
		limit: PAGE_SIZE,
		date_from: filters.dateFrom || undefined,
		date_to: filters.dateTo || undefined,
		employee: filters.employee ? Number(filters.employee) : undefined,
		state: (filters.state as OrderBotMessageState) || undefined,
		search: filters.search || undefined,
	});
	const rows = data?.results ?? [];
	const actionMutation = useOrderBotActionMutation();

	async function handleAction(action: 'send' | 'delete', row: OrderBotMessage) {
		try {
			await actionMutation.mutateAsync({ action, id: row.id });
			notify({
				title:
					action === 'send'
						? `${row.employee_name}: qayta yuborilmoqda`
						: `${row.employee_name}: botdan o'chirilmoqda`,
			});
		} catch (err) {
			notify({
				title: 'Xatolik',
				text: getApiErrorMessage(err, action === 'send' ? "Yuborib bo'lmadi" : "O'chirib bo'lmadi"),
			});
		}
	}

	return (
		<Panel title='Hodim Telegram Yuborish' onReload={() => refetch()} className='mb-0'>
			<div className='mb-4 flex flex-wrap items-end gap-3'>
				<div>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanadan</label>
					<DatePicker value={filters.dateFrom} onChange={(value) => updateFilters({ dateFrom: value })} />
				</div>
				<div>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanagacha</label>
					<DatePicker value={filters.dateTo} onChange={(value) => updateFilters({ dateTo: value })} />
				</div>
				<div className='w-52'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Hodim</label>
					<Combobox
						value={filters.employee}
						onChange={(value) => updateFilters({ employee: value })}
						options={(data?.employees ?? []).map((e) => ({ value: String(e.id), label: e.name }))}
						placeholder='Barchasi'
						clearable
					/>
				</div>
				<div className='w-52'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Holati</label>
					<Combobox
						value={filters.state}
						onChange={(value) => updateFilters({ state: value })}
						options={data?.states ?? []}
						placeholder='Barchasi'
						clearable
					/>
				</div>
				<div className='w-52'>
					<label htmlFor='employee-bot-search' className='mb-1 block text-xs font-semibold text-ca-heading'>
						Mijoz
					</label>
					<Input
						id='employee-bot-search'
						type='search'
						placeholder='Mijoz ismi'
						value={searchText}
						onChange={(e) => setSearchText(e.target.value)}
					/>
				</div>
				{(Object.values(filters).some(Boolean) || searchText) && (
					<Button
						type='button'
						variant='default'
						size='sm'
						onClick={() => {
							setSearchText('');
							updateFilters(EMPTY_FILTERS);
						}}
					>
						Tozalash
					</Button>
				)}
			</div>

			<div className={cn('overflow-x-auto border border-ca-border', isPlaceholderData && 'opacity-60')}>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Sana</TableHead>
							<TableHead>Vaqt</TableHead>
							<TableHead>Buyurtma</TableHead>
							<TableHead>Hodim</TableHead>
							<TableHead>Xabar</TableHead>
							<TableHead>Holati</TableHead>
							<TableHead>Kim yubordi</TableHead>
							<TableHead className='text-right'>Harakatlar</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{(isLoading || isError || rows.length === 0) && (
							<TableRow>
								<TableCell colSpan={8} className={cn('text-center', isError && 'text-ca-red')}>
									{isLoading
										? 'Yuklanmoqda...'
										: isError
											? getApiErrorMessage(error, 'Xatolik yuz berdi')
											: 'Bunday xabar topilmadi'}
								</TableCell>
							</TableRow>
						)}
						{!isError &&
							groupByDay(rows).map((group) =>
								group.rows.map((row, index) => {
									const isPending = actionMutation.isPending && actionMutation.variables.id === row.id;
									const { print_url: printUrl } = row;
									return (
										<TableRow key={row.id}>
											{index === 0 && (
												<TableCell rowSpan={group.rows.length} className='font-semibold text-ca-heading'>
													{group.day}
												</TableCell>
											)}
											<TableCell>{formatDateTime(row.created_time).split(' ')[1]}</TableCell>
											<TableCell>
												<span className='font-semibold text-ca-heading'>{row.client_name}</span>
												<div className='text-xs'>{formatDateTime(row.order_time)}</div>
											</TableCell>
											<TableCell>{row.employee_name}</TableCell>
											<TableCell>{row.kind_display}</TableCell>
											<TableCell>
												<span className={cn('font-semibold', STATE_CLASS[row.state])}>{row.state_display}</span>
												{row.note && <div className='text-xs'>{row.note}</div>}
											</TableCell>
											<TableCell>{row.sent_by_name || 'Avtomatik'}</TableCell>
											<TableCell>
												<div className='flex justify-end gap-1.5'>
													{canWrite && (
														<Button
															type='button'
															variant='success'
															size='icon'
															title='Qayta yuborish'
															aria-label={`${row.employee_name}: qayta yuborish`}
															disabled={!row.can_send || isPending}
															onClick={() => handleAction('send', row)}
														>
															<FaPaperPlane />
														</Button>
													)}
													<Button
														type='button'
														variant='default'
														size='icon'
														title="Buyurtma ro'yxatini ko'rish"
														aria-label={`${row.client_name}: buyurtma ro'yxatini ko'rish`}
														disabled={!printUrl || pdf.busy}
														onClick={() => printUrl && pdf.open(() => orderAccountHistoryService.printByUrl(printUrl))}
													>
														<FaExpand />
													</Button>
													{canWrite && (
														<Button
															type='button'
															variant='danger'
															size='icon'
															title="Botdan o'chirish"
															aria-label={`${row.employee_name}: botdan o'chirish`}
															disabled={!row.can_delete || isPending}
															onClick={() => handleAction('delete', row)}
														>
															<FaTrash />
														</Button>
													)}
												</div>
											</TableCell>
										</TableRow>
									);
								}),
							)}
					</TableBody>
				</Table>
			</div>

			{data && data.pagination.lastPage > 1 && (
				<div className='mt-3 flex justify-end'>
					<Pagination page={page} totalPages={data.pagination.lastPage} onPageChange={setPage} />
				</div>
			)}
		</Panel>
	);
}
