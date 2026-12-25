import { createColumnHelper, type ColumnFiltersState, type PaginationState } from '@tanstack/react-table';
import { useCallback, useMemo, useState } from 'react';
import { FaCheck, FaExclamationTriangle, FaFilePdf, FaList } from 'react-icons/fa';
import { Badge, Button, DataTable, DatePicker, Panel, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage, getApiErrorMessageAsync } from '@/lib/errors';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { useSkladTypeListQuery } from '@/services/sklad-type/sklad-type.queries';
import { useWarehouseTransferListQuery } from '@/services/warehouse-transfer/warehouse-transfer.queries';
import { warehouseTransferService } from '@/services/warehouse-transfer/warehouse-transfer.service';
import type {
	WarehouseTransfer,
	WarehouseTransferStatus,
} from '@/services/warehouse-transfer/warehouse-transfer.types';
import ConfirmTransferModal from '@/pages/WarehouseTransferHistoryPage/components/ConfirmTransferModal';
import DispatchListModal from '@/pages/WarehouseTransferHistoryPage/components/DispatchListModal';
import { formatDateTime } from '@/lib/date';

const userLabel = (u: { username: string; first_name: string; last_name: string }) =>
	`${u.last_name} ${u.first_name}`.trim() || u.username;

const staffColumnHelper = createColumnHelper<WarehouseTransfer>();

export default function WarehouseStaffTab() {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();

	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
	const [dateFrom, setDateFrom] = useState('');
	const [dateTo, setDateTo] = useState('');
	const [dispatchTransferId, setDispatchTransferId] = useState<number | null>(null);
	const [printing, setPrinting] = useState<{ id: number; kind: 'staff' | 'admin' } | null>(null);
	const [confirmTransfer, setConfirmTransfer] = useState<WarehouseTransfer | null>(null);

	const { data: skladTypesData } = useSkladTypeListQuery({ limit: 100 });

	const skladTypeFilterOptions = useMemo(
		() => (skladTypesData?.results ?? []).map((t) => ({ value: String(t.id), label: t.name })),
		[skladTypesData],
	);

	const fromFilter = columnFilters.find((f) => f.id === 'from_type_sklad')?.value as string | undefined;
	const toFilter = columnFilters.find((f) => f.id === 'to_type_sklad')?.value as string | undefined;
	const statusFilter = columnFilters.find((f) => f.id === 'status')?.value as string | undefined;

	const {
		data: listData,
		isLoading,
		isFetching,
		isError,
		error,
		refetch,
	} = useWarehouseTransferListQuery({
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		from_type_sklad: fromFilter ? Number(fromFilter) : undefined,
		to_type_sklad: toFilter ? Number(toFilter) : undefined,
		status: (statusFilter as WarehouseTransferStatus) || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
	});
	const results = listData?.results ?? [];
	const meta = listData?.pagination;

	const handlePrint = useCallback(
		// Staff: only the products to prepare; admin: the whole transfer.
		async (id: number, kind: 'staff' | 'admin') => {
			const tab = openPendingTab();
			setPrinting({ id, kind });
			try {
				const blob =
					kind === 'staff'
						? await warehouseTransferService.printDispatchList(id)
						: await warehouseTransferService.print(id);
				loadBlobIntoTab(blob, tab);
			} catch (err) {
				tab?.close();
				notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
			} finally {
				setPrinting(null);
			}
		},
		[notify],
	);

	const columns = useMemo(
		() => [
			staffColumnHelper.display({
				id: 'index',
				header: '#',
				size: 50,
				enableColumnFilter: false,
				cell: ({ row }) => pagination.pageIndex * pagination.pageSize + row.index + 1,
			}),
			staffColumnHelper.accessor('created_time', {
				header: 'Sana',
				size: 100,
				enableColumnFilter: false,
				cell: (info) =>
					formatDateTime(info.getValue()),
			}),
			staffColumnHelper.accessor('from_type_sklad', {
				header: 'Qayerdan',
				cell: (info) => info.row.original.from_type_sklad_detail?.name ?? '',
				meta: { filterVariant: 'select', filterOptions: skladTypeFilterOptions, filterPlaceholder: 'Barchasi' },
			}),
			staffColumnHelper.accessor('to_type_sklad', {
				header: 'Qayerga',
				cell: (info) => info.row.original.to_type_sklad_detail?.name ?? '',
				meta: { filterVariant: 'select', filterOptions: skladTypeFilterOptions, filterPlaceholder: 'Barchasi' },
			}),
			staffColumnHelper.accessor('items_count', {
				header: 'Tovarlar soni',
				size: 110,
				enableColumnFilter: false,
			}),
			staffColumnHelper.display({
				id: 'created_by',
				header: 'Kim yaratgan',
				enableColumnFilter: false,
				cell: ({ row }) => {
					const u = row.original.created_by_detail;
					return u ? userLabel(u) : '';
				},
			}),
			staffColumnHelper.accessor('is_confirmed', {
				header: 'Holati',
				enableColumnFilter: false,
				cell: (info) => (
					<Badge variant={info.getValue() ? 'success' : 'warning'}>
						{info.getValue() ? 'Bajarildi' : 'Jarayonda'}
					</Badge>
				),
			}),
			staffColumnHelper.display({
				id: 'confirmed_by',
				header: 'Kim tasdiqladi',
				enableColumnFilter: false,
				cell: ({ row }) => {
					const u = row.original.confirmed_by_detail;
					return u ? userLabel(u) : '';
				},
			}),
			staffColumnHelper.accessor('confirmed_at', {
				header: 'Tasdiqlangan vaqti',
				enableColumnFilter: false,
				cell: (info) => {
					const value = info.getValue();
					return value
						? formatDateTime(value)
						: '';
				},
			}),
			staffColumnHelper.accessor('confirmation_note', {
				header: 'Tasdiqlash izohi',
				enableColumnFilter: false,
				cell: (info) => info.getValue() ?? '',
			}),
			staffColumnHelper.display({
				id: 'actions',
				header: 'Harakatlar',
				meta: { align: 'right' },
				enableColumnFilter: false,
				size: 170,
				cell: ({ row }) => (
					<div className='ml-auto flex w-[134px] flex-wrap justify-end gap-1.5'>
						{canWrite && row.original.can_confirm && !row.original.is_confirmed && (
							<Button
								type='button'
								variant='success'
								size='icon'
								title='Tasdiqlash'
								aria-label='Tasdiqlash'
								onClick={() => setConfirmTransfer(row.original)}
							>
								<FaCheck />
							</Button>
						)}
						<Button
							type='button'
							variant='info'
							size='icon'
							aria-label="Tayyorlash ro'yxati"
							onClick={() => setDispatchTransferId(row.original.id)}
						>
							<FaList />
						</Button>

						{(['staff', 'admin'] as const).map((kind) => (
							<Button
								key={kind}
								type='button'
								variant={kind === 'staff' ? 'success' : 'warning'}
								size='sm'
								className='h-9 w-16 px-1! lg:h-7'
								title={kind === 'staff' ? 'Hodim uchun chop qilish' : 'Admin uchun chop qilish'}
								disabled={printing !== null}
								onClick={() => handlePrint(row.original.id, kind)}
							>
								<FaFilePdf className='mr-1' /> {kind === 'staff' ? 'Hodim' : 'Admin'}
							</Button>
						))}
					</div>
				),
			}),
		],
		[skladTypeFilterOptions, printing, handlePrint, pagination, canWrite],
	);

	return (
		<>
			<Panel title='Xodim uchun tayyorlash ro‘yxati' onReload={() => refetch()}>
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
					columns={columns}
					data={results}
					manualPagination
					manualFiltering
					pageCount={meta?.lastPage ?? -1}
					totalRows={meta?.total}
					pagination={pagination}
					onPaginationChange={setPagination}
					columnFilters={columnFilters}
					onColumnFiltersChange={(filters) => {
						setColumnFilters(filters);
						setPagination((p) => ({ ...p, pageIndex: 0 }));
					}}
					enablePagination
					enableGlobalFilter={false}
					enableColumnFilters
					enableColumnVisibility
					columnVisibilityKey='warehouse-transfer-staff'
					enableSorting={false}
					enableStriping
					isLoading={isLoading || isFetching}
					emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
					emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>
			</Panel>

			{dispatchTransferId !== null && (
				<DispatchListModal
					open={dispatchTransferId !== null}
					setOpen={(open) => !open && setDispatchTransferId(null)}
					transferId={dispatchTransferId}
				/>
			)}

			{confirmTransfer && (
				<ConfirmTransferModal
					open={confirmTransfer !== null}
					setOpen={(open) => !open && setConfirmTransfer(null)}
					transfer={confirmTransfer}
					onConfirmed={() => setConfirmTransfer(null)}
				/>
			)}
		</>
	);
}
