import { createColumnHelper, type ColumnFiltersState, type PaginationState } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { FaCheck, FaEdit, FaExclamationTriangle, FaExpand, FaTrash, FaUserPlus, FaUsersCog } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import TransferStateBadge from '@/components/TransferStateBadge';
import { Button, DataTable, DatePicker, Panel } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { useSkladTypeListQuery } from '@/services/sklad-type/sklad-type.queries';
import { useWarehouseTransferListQuery } from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type {
	WarehouseTransfer,
	WarehouseTransferState,
} from '@/services/warehouse-transfer/warehouse-transfer.types';
import AssignEmployeesModal from '@/pages/WarehouseTransferHistoryPage/components/AssignEmployeesModal';
import DeleteTransferModal from '@/pages/WarehouseTransferHistoryPage/components/DeleteTransferModal';
import ConfirmTransferModal from '@/pages/WarehouseTransferHistoryPage/components/ConfirmTransferModal';
import { formatDateTime } from '@/lib/date';

const userLabel = (u: { username: string; first_name: string; last_name: string }) =>
	`${u.last_name} ${u.first_name}`.trim() || u.username;

const STATE_FILTER_OPTIONS: { value: WarehouseTransferState; label: string }[] = [
	{ value: 'new', label: 'Yangi' },
	{ value: 'in_progress', label: 'Jarayonda' },
	{ value: 'done', label: 'Bajarildi' },
];

/** Names shown in the table before the rest is folded into "yana N kishi". */
const MAX_EMPLOYEE_NAMES = 3;

const historyColumnHelper = createColumnHelper<WarehouseTransfer>();

export default function TransferHistoryTab() {
	const navigate = useNavigate();
	const { canWrite, isSuperAdmin } = useCurrentCompany();

	const [historyPagination, setHistoryPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [historyColumnFilters, setHistoryColumnFilters] = useState<ColumnFiltersState>([]);
	const [dateFrom, setDateFrom] = useState('');
	const [dateTo, setDateTo] = useState('');
	const [assignTransfer, setAssignTransfer] = useState<WarehouseTransfer | null>(null);
	const [deleteTransfer, setDeleteTransfer] = useState<WarehouseTransfer | null>(null);
	const [confirmTransfer, setConfirmTransfer] = useState<WarehouseTransfer | null>(null);

	const { data: skladTypesData } = useSkladTypeListQuery({ limit: 100 });

	const skladTypeFilterOptions = useMemo(
		() => (skladTypesData?.results ?? []).map((t) => ({ value: String(t.id), label: t.name })),
		[skladTypesData],
	);

	const fromFilter = historyColumnFilters.find((f) => f.id === 'from_type_sklad')?.value as string | undefined;
	const toFilter = historyColumnFilters.find((f) => f.id === 'to_type_sklad')?.value as string | undefined;
	const stateFilter = historyColumnFilters.find((f) => f.id === 'state')?.value as string | undefined;

	const {
		data: historyData,
		isLoading: isHistoryLoading,
		isFetching: isHistoryFetching,
		isError: isHistoryError,
		error: historyError,
		refetch: refetchHistory,
	} = useWarehouseTransferListQuery({
		page: historyPagination.pageIndex + 1,
		limit: historyPagination.pageSize,
		from_type_sklad: fromFilter ? Number(fromFilter) : undefined,
		to_type_sklad: toFilter ? Number(toFilter) : undefined,
		state: (stateFilter as WarehouseTransferState) || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
	});
	const historyResults = historyData?.results ?? [];
	const historyMeta = historyData?.pagination;

	const historyColumns = useMemo(
		() => [
			historyColumnHelper.accessor('id', {
				header: '№',
				size: 60,
				enableColumnFilter: false,
				cell: (info) => <span className='font-semibold text-ca-heading'>{info.getValue()}</span>,
			}),
			historyColumnHelper.accessor('created_time', {
				header: 'Sana',
				size: 100,
				enableColumnFilter: false,
				cell: (info) =>
					formatDateTime(info.getValue()),
			}),
			historyColumnHelper.accessor('from_type_sklad', {
				header: 'Qayerdan',
				cell: (info) => info.row.original.from_type_sklad_detail?.name ?? '',
				meta: { filterVariant: 'select', filterOptions: skladTypeFilterOptions, filterPlaceholder: 'Barchasi' },
			}),
			historyColumnHelper.accessor('to_type_sklad', {
				header: 'Qayerga',
				cell: (info) => info.row.original.to_type_sklad_detail?.name ?? '',
				meta: { filterVariant: 'select', filterOptions: skladTypeFilterOptions, filterPlaceholder: 'Barchasi' },
			}),
			historyColumnHelper.accessor('items_count', {
				header: 'Tovarlar soni',
				size: 110,
				enableColumnFilter: false,
			}),
			historyColumnHelper.display({
				id: 'created_by',
				header: 'Kim yaratgan',
				enableColumnFilter: false,
				cell: ({ row }) => {
					const u = row.original.created_by_detail;
					return u ? userLabel(u) : '';
				},
			}),

			historyColumnHelper.accessor('state', {
				header: 'Holati',
				cell: ({ row }) => <TransferStateBadge transfer={row.original} />,
				meta: { filterVariant: 'select', filterOptions: STATE_FILTER_OPTIONS, filterPlaceholder: 'Barchasi' },
			}),
			historyColumnHelper.display({
				id: 'employees',
				header: 'Biriktirilgan hodimlar',
				enableColumnFilter: false,
				cell: ({ row }) => {
					const names = (row.original.employees ?? []).map((e) => e.name);
					if (names.length === 0) return 'Biriktirilmagan';
					const rest = names.slice(MAX_EMPLOYEE_NAMES);
					return (
						<>
							{names.slice(0, MAX_EMPLOYEE_NAMES).map((name, i) => (
								<div key={i} className='text-ca-heading'>
									{name}
								</div>
							))}
							{rest.length > 0 && <div title={rest.join(', ')}>yana {rest.length} kishi</div>}
						</>
					);
				},
			}),
			historyColumnHelper.display({
				id: 'confirmed_by',
				header: 'Kim tasdiqladi',
				enableColumnFilter: false,
				cell: ({ row }) => {
					const u = row.original.confirmed_by_detail;
					return (
						<>
							{u && userLabel(u)}
							<div className='text-xs'>{formatDateTime(row.original.confirmed_at)}</div>
						</>
					);
				},
			}),
			historyColumnHelper.display({
				id: 'actions',
				header: 'Harakatlar',
				meta: { align: 'right' },
				enableColumnFilter: false,
				size: 130,
				cell: ({ row }) => (
					<div className='ml-auto flex w-[120px] flex-wrap justify-end gap-1.5 lg:w-24'>
						{canWrite && row.original.can_assign && (
							<Button
								type='button'
								variant='purple'
								size='icon'
								title={row.original.state === 'new' ? 'Hodimga biriktirish' : 'Hodimlarni almashtirish'}
								aria-label={row.original.state === 'new' ? 'Hodimga biriktirish' : 'Hodimlarni almashtirish'}
								onClick={() => setAssignTransfer(row.original)}
							>
								{row.original.state === 'new' ? <FaUserPlus /> : <FaUsersCog />}
							</Button>
						)}
						{canWrite && row.original.can_confirm && (
							<Button
								type='button'
								variant='warning'
								size='icon'
								title='Tasdiqlash'
								aria-label='Tasdiqlash'
								onClick={() => setConfirmTransfer(row.original)}
							>
								<FaCheck />
							</Button>
						)}
						{canWrite && row.original.can_edit && (
							<Button
								type='button'
								variant='info'
								size='icon'
								title="O'zgartirish"
								aria-label="O'zgartirish"
								onClick={() => navigate(`/warehouse-transfer/${row.original.id}/edit`)}
							>
								<FaEdit />
							</Button>
						)}
						<Button
							type='button'
							variant='default'
							size='icon'
							title="Ko'rish"
							aria-label="Ko'rish"
							onClick={() => navigate(`/warehouse-transfer/${row.original.id}`)}
						>
							<FaExpand />
						</Button>
						{canWrite && row.original.can_edit && (
							<Button
								type='button'
								variant='danger'
								size='icon'
								title="O'chirish"
								aria-label="O'chirish"
								onClick={() => setDeleteTransfer(row.original)}
							>
								<FaTrash />
							</Button>
						)}
					</div>
				),
			}),
		],
		[skladTypeFilterOptions, navigate, canWrite],
	);

	return (
		<>
			<Panel title='Transfer tarixi' onReload={() => refetchHistory()}>
				<div className='mb-4 flex flex-wrap items-end gap-3'>
					<div>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanadan</label>
						<DatePicker value={dateFrom} onChange={setDateFrom} />
					</div>
					<div>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanagacha</label>
						<DatePicker value={dateTo} onChange={setDateTo} />
					</div>
					{(dateFrom || dateTo) && (
						<Button
							type='button'
							variant='default'
							size='sm'
							onClick={() => {
								setDateFrom('');
								setDateTo('');
							}}
						>
							Tozalash
						</Button>
					)}
				</div>

				<DataTable
					columns={historyColumns}
					data={historyResults}
					manualPagination
					manualFiltering
					pageCount={historyMeta?.lastPage ?? -1}
					totalRows={historyMeta?.total}
					pagination={historyPagination}
					onPaginationChange={setHistoryPagination}
					columnFilters={historyColumnFilters}
					onColumnFiltersChange={(filters) => {
						setHistoryColumnFilters(filters);
						setHistoryPagination((p) => ({ ...p, pageIndex: 0 }));
					}}
					enablePagination
					enableGlobalFilter={false}
					enableColumnFilters
					enableColumnVisibility
					columnVisibilityKey='warehouse-transfer-history'
					enableSorting={false}
					enableStriping
					isLoading={isHistoryLoading || isHistoryFetching}
					emptyMessage={
						isHistoryError ? getApiErrorMessage(historyError, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"
					}
					emptyIcon={isHistoryError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>

				{!isSuperAdmin && (
					<p className='mt-3 text-xs text-ca-text'>
						O'zingiz bugun yaratgan transferlarni o'zgartirishingiz va o'chirishingiz mumkin. Qolganlarini faqat
						Super Admin o'zgartiradi.
					</p>
				)}
			</Panel>

			{assignTransfer && (
				<AssignEmployeesModal
					transferId={assignTransfer.id}
					fromName={assignTransfer.from_type_sklad_detail?.name ?? ''}
					toName={assignTransfer.to_type_sklad_detail?.name ?? ''}
					itemsCount={assignTransfer.items_count}
					isReassign={assignTransfer.state !== 'new'}
					onClose={() => setAssignTransfer(null)}
				/>
			)}

			{deleteTransfer && (
				<DeleteTransferModal
					open
					setOpen={(open) => !open && setDeleteTransfer(null)}
					transfer={deleteTransfer}
					onDeleted={() => setDeleteTransfer(null)}
				/>
			)}

			{confirmTransfer && (
				<ConfirmTransferModal
					open
					setOpen={(open) => !open && setConfirmTransfer(null)}
					transfer={confirmTransfer}
					onConfirmed={() => setConfirmTransfer(null)}
				/>
			)}
		</>
	);
}
