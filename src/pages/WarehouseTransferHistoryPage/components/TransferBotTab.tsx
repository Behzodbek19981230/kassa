import { Fragment, useState } from 'react';
import { FaPaperPlane, FaTrash, FaUsersCog } from 'react-icons/fa';
import TransferStateBadge from '@/components/TransferStateBadge';
import {
	Button,
	DatePicker,
	Pagination,
	Panel,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
	useTransferBotActionMutation,
	useTransferBotMessagesQuery,
} from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type {
	WarehouseTransferBotActionResponse,
	WarehouseTransferBotEmployee,
	WarehouseTransferBotRow,
	WarehouseTransferBotStatus,
} from '@/services/warehouse-transfer/warehouse-transfer.types';
import AssignEmployeesModal from '@/pages/WarehouseTransferHistoryPage/components/AssignEmployeesModal';

const PAGE_SIZE = 20;
const ALL = 'all';

const STATUS_CLASS: Record<WarehouseTransferBotStatus, string> = {
	sent: 'text-ca-green',
	failed: 'text-ca-red',
	not_connected: 'text-ca-orange',
	archived: 'text-ca-orange',
	queued: 'text-ca-text',
	not_sent: 'text-ca-text',
	deleting: 'text-ca-text',
	deleted: 'text-ca-text',
};

const SKIP_REASON: Record<WarehouseTransferBotActionResponse['skipped'][number]['reason'], string> = {
	archived: 'arxivda',
	not_connected: 'botga ulanmagan',
	queued: 'navbatda turibdi',
	not_found: 'topilmadi',
};

function sendTitle(employee: WarehouseTransferBotEmployee) {
	if (employee.bot_status === 'archived') return 'Arxivdagi hodimga yuborilmaydi';
	if (employee.bot_status === 'not_connected') return 'Hodim botga ulanmagan';
	return 'Qayta yuborish';
}

/** Which employees got a transfer's picture in the Telegram bot, with resend and delete. */
export default function TransferBotTab() {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const [page, setPage] = useState(1);
	const [dateFrom, setDateFrom] = useState('');
	const [dateTo, setDateTo] = useState('');
	const [botStatus, setBotStatus] = useState<WarehouseTransferBotStatus | ''>('');
	const [assignRow, setAssignRow] = useState<WarehouseTransferBotRow | null>(null);

	const { data, isLoading, isError, error, isPlaceholderData, refetch } = useTransferBotMessagesQuery({
		page,
		limit: PAGE_SIZE,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
		bot_status: botStatus || undefined,
	});
	const rows = data?.results ?? [];
	const actionMutation = useTransferBotActionMutation();

	/** Without `employee` the action applies to everyone the transfer is assigned to. */
	async function handleAction(action: 'send' | 'delete', row: WarehouseTransferBotRow, employee?: WarehouseTransferBotEmployee) {
		if (employee && employee.id === null) return;
		try {
			const { count, skipped } = await actionMutation.mutateAsync({
				action,
				id: row.id,
				employees: employee?.id ? [employee.id] : undefined,
			});
			const skippedText = skipped
				.map((s) => {
					const name = row.employees.find((e) => e.id === s.employee)?.name ?? 'Hodim';
					return `${name}: ${SKIP_REASON[s.reason] ?? s.reason}`;
				})
				.join(', ');
			notify({
				title:
					action === 'send'
						? `№${row.id}: ${count} hodimga qayta yuborilmoqda`
						: `№${row.id}: ${count} hodimning botidan o'chirilmoqda`,
				text: skippedText ? `O'tkazib yuborildi: ${skippedText}` : undefined,
			});
		} catch (err) {
			notify({
				title: 'Xatolik',
				text: getApiErrorMessage(err, action === 'send' ? "Yuborib bo'lmadi" : "O'chirib bo'lmadi"),
			});
		}
	}

	const pendingFor = (rowId: number) => actionMutation.isPending && actionMutation.variables.id === rowId;

	return (
		<>
			<Panel title='Transfer bot xabarnoma' onReload={() => refetch()}>
				<div className='mb-4 flex flex-wrap items-end gap-3'>
					<div>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanadan</label>
						<DatePicker
							value={dateFrom}
							onChange={(value) => {
								setDateFrom(value);
								setPage(1);
							}}
						/>
					</div>
					<div>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanagacha</label>
						<DatePicker
							value={dateTo}
							onChange={(value) => {
								setDateTo(value);
								setPage(1);
							}}
						/>
					</div>
					<div className='w-52'>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Bot holati</label>
						<Select
							value={botStatus || ALL}
							onValueChange={(value) => {
								setBotStatus(value === ALL ? '' : (value as WarehouseTransferBotStatus));
								setPage(1);
							}}
						>
							<SelectTrigger>
								<SelectValue placeholder='Barchasi' />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value={ALL}>Barchasi</SelectItem>
								{(data?.bot_statuses ?? []).map((status) => (
									<SelectItem key={status.value} value={status.value}>
										{status.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{(dateFrom || dateTo || botStatus) && (
						<Button
							type='button'
							variant='default'
							size='sm'
							onClick={() => {
								setDateFrom('');
								setDateTo('');
								setBotStatus('');
								setPage(1);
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
								<TableHead>Transfer</TableHead>
								<TableHead>Yo'nalish</TableHead>
								<TableHead>Holati</TableHead>
								<TableHead>Hodim</TableHead>
								<TableHead>Bot holati</TableHead>
								<TableHead>Yuborilgan vaqti</TableHead>
								<TableHead className='text-right'>Harakatlar</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{(isLoading || isError || rows.length === 0) && (
								<TableRow>
									<TableCell colSpan={7} className={cn('text-center', isError && 'text-ca-red')}>
										{isLoading
											? 'Yuklanmoqda...'
											: isError
												? getApiErrorMessage(error, 'Xatolik yuz berdi')
												: "Ma'lumot topilmadi"}
									</TableCell>
								</TableRow>
							)}
							{!isError &&
								rows.map((row) => {
									const isPending = pendingFor(row.id);
									// A filtered row may hide employees who can still be sent to.
									const canSendAll = Boolean(botStatus) || row.employees.some((e) => e.can_send);
									const span = Math.max(1, row.employees.length);
									return (
										<Fragment key={row.id}>
											{row.employees.map((employee, index) => (
												<TableRow key={employee.id ?? `deleted-${index}`}>
													{index === 0 && (
														<>
															<TableCell rowSpan={span} className='border-t-2'>
																<span className='font-semibold text-ca-heading'>№{row.id}</span>
																<div className='text-xs'>{formatDateTime(row.created_time)}</div>
																{canWrite && (
																	<div className='mt-2 flex gap-1.5'>
																		{row.can_assign && (
																			<Button
																				type='button'
																				variant='purple'
																				size='icon'
																				title='Hodimlarni almashtirish'
																				aria-label={`№${row.id}: hodimlarni almashtirish`}
																				onClick={() => setAssignRow(row)}
																			>
																				<FaUsersCog />
																			</Button>
																		)}
																		<Button
																			type='button'
																			variant='success'
																			size='icon'
																			title='Hammasiga qayta yuborish'
																			aria-label={`№${row.id}: hammasiga qayta yuborish`}
																			disabled={!canSendAll || isPending}
																			onClick={() => handleAction('send', row)}
																		>
																			<FaPaperPlane />
																		</Button>
																	</div>
																)}
															</TableCell>
															<TableCell rowSpan={span} className='border-t-2'>
																{row.from_name} → {row.to_name}
															</TableCell>
															<TableCell rowSpan={span} className='border-t-2'>
																<TransferStateBadge transfer={row} />
															</TableCell>
														</>
													)}
													<TableCell className={cn(index === 0 && 'border-t-2')}>
														<span className='font-semibold text-ca-heading'>{employee.name}</span>
														<div className='text-xs'>{employee.role_name}</div>
													</TableCell>
													<TableCell className={cn(index === 0 && 'border-t-2')}>
														<span className={cn('font-semibold', STATUS_CLASS[employee.bot_status])}>
															{employee.bot_status_display}
														</span>
														{employee.error && <div className='text-xs'>{employee.error}</div>}
														{employee.is_updated && (
															<div className='text-xs'>Transfer o'zgargach yangilangan</div>
														)}
													</TableCell>
													<TableCell className={cn('whitespace-nowrap', index === 0 && 'border-t-2')}>
														{formatDateTime(employee.sent_at)}
													</TableCell>
													<TableCell className={cn(index === 0 && 'border-t-2')}>
														{canWrite && (
															<div className='flex justify-end gap-1.5'>
																<Button
																	type='button'
																	variant='success'
																	size='icon'
																	title={sendTitle(employee)}
																	aria-label={`${employee.name}: qayta yuborish`}
																	disabled={!employee.can_send || employee.id === null || isPending}
																	onClick={() => handleAction('send', row, employee)}
																>
																	<FaPaperPlane />
																</Button>
																<Button
																	type='button'
																	variant='danger'
																	size='icon'
																	title="Botdan o'chirish"
																	aria-label={`${employee.name}: botdan o'chirish`}
																	disabled={!employee.can_delete || employee.id === null || isPending}
																	onClick={() => handleAction('delete', row, employee)}
																>
																	<FaTrash />
																</Button>
															</div>
														)}
													</TableCell>
												</TableRow>
											))}
										</Fragment>
									);
								})}
						</TableBody>
					</Table>
				</div>

				{data && data.pagination.lastPage > 1 && (
					<div className='mt-3 flex justify-end'>
						<Pagination page={page} totalPages={data.pagination.lastPage} onPageChange={setPage} />
					</div>
				)}
			</Panel>

			{assignRow && (
				<AssignEmployeesModal
					transferId={assignRow.id}
					fromName={assignRow.from_name}
					toName={assignRow.to_name}
					isReassign={assignRow.state !== 'new'}
					onClose={() => setAssignRow(null)}
				/>
			)}
		</>
	);
}
