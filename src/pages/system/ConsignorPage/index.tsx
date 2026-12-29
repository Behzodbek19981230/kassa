import {
	createColumnHelper,
	type ColumnFiltersState,
	type PaginationState,
	type SortingState,
} from '@tanstack/react-table';
import { useState } from 'react';
import { FaEdit, FaExclamationTriangle, FaTrash } from 'react-icons/fa';
import { Button, buttonProps, DataTable, Panel } from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { loadCountryOptions } from '@/pages/TwoStageImport/options';
import ConsignorFormModal from '@/pages/system/ConsignorPage/components/ConsignorFormModal';
import DeleteConsignorModal from '@/pages/system/ConsignorPage/components/DeleteConsignorModal';
import { useConsignorListQuery } from '@/services/consignor/consignor.queries';
import { CONSIGNOR_TYPE_OPTIONS } from '@/services/consignor/consignor.types';
import type { Consignor, ConsignorType } from '@/services/consignor/consignor.types';

const columnHelper = createColumnHelper<Consignor>();

export default function ConsignorPage() {
	const { canWrite } = useCurrentCompany();
	// Sklad Manager may view and add; editing and deleting stay Super Admin only.
	const { canManageConsignor, canEditConsignor } = usePermissions();
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [sorting, setSorting] = useState<SortingState>([]);
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

	const ordering = sorting.length ? `${sorting[0].desc ? '-' : ''}${sorting[0].id}` : undefined;
	const nameFilter = columnFilters.find((f) => f.id === 'name')?.value as string | undefined;
	const typeFilter = columnFilters.find((f) => f.id === 'type')?.value as ConsignorType | undefined;
	const countryFilter = columnFilters.find((f) => f.id === 'country')?.value as string | undefined;

	const { data, isLoading, isFetching, isError, error, refetch } = useConsignorListQuery({
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		search: nameFilter || undefined,
		type: typeFilter || undefined,
		country: Number(countryFilter) || undefined,
		ordering,
	});

	const results = data?.results ?? [];
	const paginationMeta = data?.pagination;

	const columns = [
		columnHelper.accessor('name', { header: 'Nomi', meta: { align: 'left' } }),
		columnHelper.accessor('type', {
			header: 'Turi',
			size: 190,
			cell: (info) => CONSIGNOR_TYPE_OPTIONS.find((o) => o.value === info.getValue())?.label ?? info.getValue(),
			meta: {
				filterVariant: 'select',
				filterOptions: CONSIGNOR_TYPE_OPTIONS,
				filterPlaceholder: 'Barchasi',
			},
		}),
		columnHelper.accessor('country', {
			header: 'Davlat',
			size: 170,
			enableSorting: false,
			cell: ({ row }) => row.original.country_detail?.name ?? '-',
			meta: {
				filterVariant: 'select',
				filterLoadOptions: loadCountryOptions,
				filterPlaceholder: 'Barchasi',
			},
		}),
		columnHelper.accessor('phone', { header: 'Telefon', size: 160, enableColumnFilter: false }),
		columnHelper.accessor('address', { header: 'Manzil', meta: { align: 'left' }, enableColumnFilter: false }),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			enableSorting: false,
			enableColumnFilter: false,
			size: 150,
			cell: ({ row }) => (
				<div className='flex justify-end gap-1'>
					{canWrite && canEditConsignor && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaEdit />, 'warning', 'icon'),
								'aria-label': 'Tahrirlash',
							}}
							dialog={ConsignorFormModal}
							dialogProps={{ mode: 'edit' as const, item: row.original }}
						/>
					)}
					{canWrite && canEditConsignor && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaTrash />, 'danger', 'icon'),
								'aria-label': "O'chirish",
							}}
							dialog={DeleteConsignorModal}
							dialogProps={{ item: row.original }}
						/>
					)}
				</div>
			),
		}),
	];

	return (
		<>

			<Panel
				title="Ro'yxat"
				actions={
					canWrite && canManageConsignor && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={buttonProps("Qo'shish +", 'info', 'sm')}
							dialog={ConsignorFormModal}
							dialogProps={{ mode: 'create' as const }}
						/>
					)
				}
				onReload={() => {
					refetch();
				}}
			>
				<DataTable
					columns={columns}
					data={results}
					manualPagination
					manualSorting
					manualFiltering
					pageCount={paginationMeta?.lastPage ?? -1}
					totalRows={paginationMeta?.total}
					pagination={pagination}
					onPaginationChange={setPagination}
					sorting={sorting}
					onSortingChange={setSorting}
					columnFilters={columnFilters}
					onColumnFiltersChange={setColumnFilters}
					enablePagination
					enableGlobalFilter={false}
					enableColumnFilters
					enableColumnVisibility
					columnVisibilityKey='consignor'
					enableSorting
					enableStriping
					isLoading={isLoading || isFetching}
					emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
					emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>
			</Panel>
		</>
	);
}
