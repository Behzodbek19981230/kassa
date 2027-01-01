import { createColumnHelper } from '@tanstack/react-table';
import { useState } from 'react';
import { FaArchive, FaEdit, FaExclamationTriangle } from 'react-icons/fa';
import {
	Button,
	buttonProps,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	DataTable,
	Panel,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import ArchiveList from '@/components/archive/ArchiveList';
import ArchiveModal from '@/components/archive/ArchiveModal';
import ArchiveSwitch from '@/components/archive/ArchiveSwitch';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import { getApiErrorMessage } from '@/lib/errors';
import CategoryFormModal from '@/pages/system/ProductCategoriesPage/components/CategoryFormModal';
import { useBrandListQuery } from '@/services/brand/brand.queries';
import { brandService } from '@/services/brand/brand.service';
import { useProductCategoryListQuery } from '@/services/product-category/product-category.queries';
import type { ProductCategory } from '@/services/product-category/product-category.types';
import type { ColumnFiltersState, PaginationState } from '@tanstack/react-table';
import type { SortingState } from '@tanstack/react-table';

const columnHelper = createColumnHelper<ProductCategory>();

export default function ProductCategoriesTab() {
	const { canWrite } = useCurrentCompany();
	// Admin may only add; edit / delete (and so the actions column) are Super Admin only.
	const { canEditProductCategories } = usePermissions();
	const canEdit = canWrite && canEditProductCategories;
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
	const [sorting, setSorting] = useState<SortingState>([]);
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

	const ordering = sorting.length ? `${sorting[0].desc ? '-' : ''}${sorting[0].id}` : undefined;
	const nameFilter = columnFilters.find((f) => f.id === 'name')?.value as string | undefined;
	const brandFilter = columnFilters.find((f) => f.id === 'brand')?.value as string | undefined;

	const { data: brandData } = useBrandListQuery({ limit: 100 });
	const brands = brandData?.results ?? [];

	const loadBrandOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await brandService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((b) => ({ value: String(b.id), label: b.name })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const { data, isLoading, isError, error, isFetching, refetch } = useProductCategoryListQuery({
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		search: nameFilter || undefined,
		brand: brandFilter ? Number(brandFilter) : undefined,
		ordering,
	});

	const results = data?.results ?? [];
	const paginationMeta = data?.pagination;

	const columns = [
		columnHelper.accessor('sorting', { header: 'Tartibi', size: 90 }),
		columnHelper.accessor('brand', {
			header: 'Model',
			size: 220,
			cell: ({row}) =>row.original?.brand_detail?.name,
			meta: {
				filterVariant: 'select',
				filterLoadOptions: loadBrandOptions,
				filterPlaceholder: 'Barcha modellar',
			},
		}),
		columnHelper.accessor('name', { header: 'Nomi' }),
		columnHelper.display({
			id: 'actions',
			header: 'Harakatlar',
			enableSorting: false,
			meta: { align: 'right' },
			cell: ({ row }) => (
				<div className='flex justify-end gap-1'>
					{/* <OpenDialogButton
						element={(props) => <Button {...props} />}
						elementProps={{ ...buttonProps(<FaEye />, 'info', 'icon'), 'aria-label': "Ko'rish" }}
						dialog={CategoryViewModal}
						dialogProps={{ item: row.original }}
					/> */}
					{canEdit && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaEdit />, 'warning', 'icon'),
								'aria-label': 'Tahrirlash',
							}}
							dialog={CategoryFormModal}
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
							dialogProps={{ resource: 'product-category' as const, id: row.original.id, name: row.original.name }}
						/>
					)}
				</div>
			),
		}),
	];

	return (
		<ArchiveSwitch
			archive={
				<ArchiveList<ProductCategory>
					resource='product-category'
					columns={[
						{ header: 'Model', value: (row) => row.brand_detail?.name ?? row.brand },
						{ header: 'Nomi', value: (row) => row.name },
					]}
				/>
			}
		>
			<Panel
				title="Ro'yxat"
				actions={
					canWrite && (
						<OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={buttonProps("Qo'shish +", 'info', 'sm')}
							dialog={CategoryFormModal}
							dialogProps={{ mode: 'create' as const, defaultBrand: brandFilter || undefined }}
						/>
					)
				}
				onReload={() => {
					void refetch();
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
					columnVisibilityKey='product-categories'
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
