import {
	createColumnHelper,
	type ColumnFiltersState,
	type PaginationState,
	type SortingState,
} from '@tanstack/react-table';
import { useState } from 'react';
import { FaArchive, FaEdit, FaExclamationTriangle } from 'react-icons/fa';
import { Button, buttonProps, DataTable, Panel } from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import ArchiveList from '@/components/archive/ArchiveList';
import ArchiveModal from '@/components/archive/ArchiveModal';
import ArchiveSwitch from '@/components/archive/ArchiveSwitch';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import { getApiErrorMessage } from '@/lib/errors';
import BrandFormModal from '@/pages/system/ModelsPage/components/BrandFormModal';
import { useBrandListQuery } from '@/services/brand/brand.queries';
import type { Brand } from '@/services/brand/brand.types';

const columnHelper = createColumnHelper<Brand>();

export default function ModelsTab() {
	const { canWrite } = useCurrentCompany();
	// Admin may only add; edit / delete (and so the actions column) are Super Admin only.
	const { canEditProductCategories } = usePermissions();
	const canEdit = canWrite && canEditProductCategories;
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [sorting, setSorting] = useState<SortingState>([]);
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

	const ordering = sorting.length ? `${sorting[0].desc ? '-' : ''}${sorting[0].id}` : undefined;
	const nameFilter = columnFilters.find((f) => f.id === 'name')?.value as string | undefined;
	const sortingFilter = columnFilters.find((f) => f.id === 'sorting')?.value as string | undefined;

	const { data, isLoading, isFetching, isError, error, refetch } = useBrandListQuery({
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		search: nameFilter || undefined,
		sorting: sortingFilter && !Number.isNaN(Number(sortingFilter)) ? Number(sortingFilter) : undefined,
		ordering,
	});

	const results = data?.results ?? [];
	const paginationMeta = data?.pagination;

	const columns = [
		columnHelper.accessor('sorting', { header: 'Tartibi', size: 100 }),
		columnHelper.accessor('name', { header: 'Nomi', meta: { align: 'left' } }),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			meta: { align: 'right' },
			enableSorting: false,
			enableColumnFilter: false,
			size: 150,
			cell: ({ row }) => (
				<div className='flex justify-end gap-1'>
					{canEdit && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaEdit />, 'warning', 'icon'),
								'aria-label': 'Tahrirlash',
							}}
							dialog={BrandFormModal}
							dialogProps={{ mode: 'edit' as const, item: row.original }}
						/>
					)}
					{canEdit && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaArchive />, 'danger', 'icon'),
								'aria-label': 'Arxivlash',
								title: 'Arxivlash',
							}}
							dialog={ArchiveModal}
							dialogProps={{ resource: 'brand' as const, id: row.original.id, name: row.original.name }}
						/>
					)}
				</div>
			),
		}),
	];

	return (
		<ArchiveSwitch
			archive={<ArchiveList<Brand> resource='brand' columns={[{ header: 'Nomi', value: (row) => row.name }]} />}
		>
			<Panel
				title="Ro'yxat"
				actions={
					canWrite && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={buttonProps("Qo'shish +", 'info', 'sm')}
							dialog={BrandFormModal}
							dialogProps={{ mode: 'create' as const }}
						/>
					)
				}
				onReload={() => {
					refetch();
				}}
			>
				<DataTable
					columns={canEdit ? columns : columns.filter((column) => column.id !== 'actions')}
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
					columnVisibilityKey='models'
					enableSorting
					enableStriping
					isLoading={isLoading || isFetching}
					emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
					emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
				/>
			</Panel>
		</ArchiveSwitch>
	);
}
