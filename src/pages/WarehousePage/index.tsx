import {
   createColumnHelper,
   type ColumnFiltersState,
   type PaginationState,
   type SortingState,
} from '@tanstack/react-table';
import { useState } from 'react';
import { FaArchive, FaEdit, FaExclamationTriangle, FaImages, FaTag, FaTelegramPlane } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import {
   Badge,
   Button,
   buttonProps,
   buttonVariants,
   type ComboboxLoadParams,
   type ComboboxLoadResult,
   DataTable,
   Panel,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import ArchiveList from '@/components/archive/ArchiveList';
import ArchiveModal from '@/components/archive/ArchiveModal';
import ArchiveSwitch from '@/components/archive/ArchiveSwitch';
import PromoBadge from '@/components/PromoBadge';
import PromoInfoModal from '@/components/PromoInfoModal';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import WarehouseEditModal from '@/pages/WarehousePage/components/WarehouseEditModal';
import WarehouseImagesModal from '@/pages/WarehousePage/components/WarehouseImagesModal';
import WarehousePromoModal from '@/pages/WarehousePage/components/WarehousePromoModal';
import WarehouseSendTelegramModal from '@/pages/WarehousePage/components/WarehouseSendTelegramModal';
import WarehouseStocksModal from '@/pages/WarehousePage/components/WarehouseStocksModal';
import { useBrandListQuery } from '@/services/brand/brand.queries';
import { brandService } from '@/services/brand/brand.service';
import { useBrandSizeTypeListQuery } from '@/services/brand-size-type/brand-size-type.queries';
import { brandSizeTypeService } from '@/services/brand-size-type/brand-size-type.service';
import { useProductCategoryListQuery } from '@/services/product-category/product-category.queries';
import { productCategoryService } from '@/services/product-category/product-category.service';
import { useWarehouseListQuery } from '@/services/warehouse/warehouse.queries';
import { PROMO_STATE_LABELS, PROMO_STATUS_OPTIONS, promoState, promoStatusLabel } from '@/services/warehouse/warehouse-promo';
import type { Warehouse, WarehousePromoState, WarehousePromoStatus } from '@/services/warehouse/warehouse.types';

const columnHelper = createColumnHelper<Warehouse>();

/** Corner dot of a status badge. */
const PROMO_DOT_CLASS: Record<WarehousePromoState, string> = {
   regular: '',
   active: 'bg-green-500',
   scheduled: 'bg-blue-500',
   expired: 'bg-slate-400',
};

export default function WarehousePage() {
   const { canWrite } = useCurrentCompany();
   const { canManageWarehouse, canSendProductToTelegram, isSuperAdmin } = usePermissions();
   const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
   const [sorting, setSorting] = useState<SortingState>([]);
   const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
   // Kept here, not in the row: a refetch swaps the rows for skeletons, which would close the dialog.
   const [promoDialog, setPromoDialog] = useState<{ mode: 'info' | 'edit'; item: Warehouse } | null>(null);
   const [onlyConfirmed, setOnlyConfirmed] = useState(false);

   const ordering = sorting.length ? `${sorting[0].desc ? '-' : ''}${sorting[0].id}` : undefined;
   const brandFilter = columnFilters.find((f) => f.id === 'brand')?.value as string | undefined;
   const categoryFilter = columnFilters.find((f) => f.id === 'product_category')?.value as string | undefined;
   const typeFilter = columnFilters.find((f) => f.id === 'type')?.value as string | undefined;
   const promoFilter = columnFilters.find((f) => f.id === 'promo_status')?.value as WarehousePromoStatus | undefined;

   const { data, isLoading, isFetching, isError, error, refetch } = useWarehouseListQuery({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      brand: brandFilter ? Number(brandFilter) : undefined,
      product_category: categoryFilter ? Number(categoryFilter) : undefined,
      type: typeFilter ? Number(typeFilter) : undefined,
      status_count: onlyConfirmed ? true : undefined,
      promo_status: promoFilter,
      ordering,
   });

   const results = data?.results ?? [];
   const paginationMeta = data?.pagination;

   const { data: brandData } = useBrandListQuery({ limit: 100 });
   const brandNameById = new Map((brandData?.results ?? []).map((b) => [b.id, b.name]));

   const { data: categoryData } = useProductCategoryListQuery({ limit: 100 });
   const categoryNameById = new Map((categoryData?.results ?? []).map((c) => [c.id, c.name]));

   const { data: typeData } = useBrandSizeTypeListQuery({ limit: 100 });
   const typeNameById = new Map((typeData?.results ?? []).map((t) => [t.id, t.name]));



   const loadBrandOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      const result = await brandService.list({ search: search || undefined, page, limit: 20 });
      return {
         options: result.results.map((b) => ({ value: String(b.id), label: b.name })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const loadCategoryOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      // Without a model every category is searchable; the model name tells same-named ones apart.
      const result = await productCategoryService.list({
         search: search || undefined,
         page,
         limit: 20,
         brand: brandFilter ? Number(brandFilter) : undefined,
      });
      return {
         options: result.results.map((c) => ({
            value: String(c.id),
            label: !brandFilter && c.brand_detail?.name ? `${c.name} (${c.brand_detail.name})` : c.name,
         })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const loadTypeOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      const result = await brandSizeTypeService.list({ search: search || undefined, page, limit: 20 });
      return {
         options: result.results.filter((t) => t.status).map((t) => ({ value: String(t.id), label: t.name })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const productLabelOf = (item: Warehouse) =>
      [
         item.brand_detail?.name ?? brandNameById.get(item.brand),
         item.product_category_detail?.name ?? categoryNameById.get(item.product_category),
      ]
         .filter(Boolean)
         .join(' ');

   const columns = [
      columnHelper.display({
         id: 'index',
         header: '#',
         size: 50,
         enableSorting: false,
         enableColumnFilter: false,
         cell: ({ row }) => pagination.pageIndex * pagination.pageSize + row.index + 1,
      }),
      columnHelper.accessor('brand', {
         header: 'Model',
         cell: (info) => info.row.original.brand_detail?.name ?? brandNameById.get(info.getValue()) ?? info.getValue(),
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadBrandOptions,
            filterSelectedLabel: (value) => brandNameById.get(Number(value)),
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('product_category', {
         header: 'Nomi',
         cell: (info) =>
            info.row.original.product_category_detail?.name ?? categoryNameById.get(info.getValue()) ?? info.getValue(),
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadCategoryOptions,
            filterSelectedLabel: (value) => categoryNameById.get(Number(value)),
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('size', {
         header: "O'lchami",
         size: 100,
         enableColumnFilter: false,
         cell: (info) => formatNumber(info.getValue()),
      }),
      columnHelper.accessor('type', {
         header: 'Tip',
         cell: (info) => {
            const value = info.getValue();
            return value ? (info.row.original.type_detail?.name ?? typeNameById.get(value) ?? value) : '';
         },
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadTypeOptions,
            filterSelectedLabel: (value) => typeNameById.get(Number(value)),
            filterPlaceholder: 'Barchasi',
         },
      }),

      columnHelper.accessor('count', {
         header: 'Soni',
         size: 90,
         enableColumnFilter: false,
         // Opens the product's stock in every sklad.
         cell: (info) => (
            <OpenDialogButton
               element={(props) => <Button {...props} />}
               elementProps={{
                  variant: 'link' as const,
                  className: 'h-auto p-0 font-semibold text-ca-theme underline',
                  children: formatNumber(info.getValue()),
                  'aria-label': "Skladlar bo'yicha soni",
               }}
               dialog={WarehouseStocksModal}
               dialogProps={{ warehouseId: info.row.original.id, productLabel: productLabelOf(info.row.original) }}
            />
         ),
      }),

      ...(isSuperAdmin
         ? [
              columnHelper.accessor('real_price', {
                 header: 'Asl narxi ($)',
                 size: 130,
                 enableColumnFilter: false,
                 cell: (info) => formatNumber(info.getValue(), 2),
              }),
           ]
         : []),
      columnHelper.accessor('worker_price', {
         header: 'Ishchi Uchun Narx ($)',
         size: 150,
         enableColumnFilter: false,
         cell: (info) => formatNumber(info.getValue(), 2),
      }),
      columnHelper.accessor('cr_date', { header: 'Sana', size: 110, enableColumnFilter: false }),
      columnHelper.accessor('is_active', {
         header: 'Holati',
         size: 100,
         enableSorting: false,
         enableColumnFilter: false,
         cell: (info) =>
            info.getValue() === false ? (
               <Badge variant='danger'>Faolmas</Badge>
            ) : (
               <Badge variant='success'>Faol</Badge>
            ),
      }),
      columnHelper.accessor('status_count', {
         header: 'Mahsulotlar sanalganligi',
         size: 160,

         enableColumnFilter: false,
         cell: (info) => (
            <span className={info.getValue() ? 'font-semibold text-ca-theme' : 'font-semibold text-ca-orange'}>
               {info.getValue() ? 'Tasdiqlangan' : 'Tasdiqlanmagan'}
            </span>
         ),
      }),
      columnHelper.accessor('promo_status', {
         header: 'Katalog statusi',
         size: 140,
         enableSorting: false,
         meta: { filterVariant: 'select', filterOptions: PROMO_STATUS_OPTIONS, filterPlaceholder: 'Barchasi' },
         cell: ({ row: { original: item } }) => {
            const state = promoState(item);
            if (!item.promo_status || state === 'regular') return <span className='text-ca-text'>Oddiy</span>;
            return (
               <button
                  type='button'
                  title={PROMO_STATE_LABELS[state]}
                  aria-label={`${promoStatusLabel(item.promo_status)}: ${PROMO_STATE_LABELS[state]}, batafsil`}
                  onClick={() => setPromoDialog({ mode: 'info', item })}
                  className='relative inline-flex cursor-pointer'
               >
                  <PromoBadge status={item.promo_status} className={state === 'active' ? undefined : 'opacity-55'} />
                  <span
                     aria-hidden
                     className={cn(
                        'absolute -top-0.5 -right-0.5 h-[9px] w-[9px] rounded-full border-2 border-ca-silver-light',
                        PROMO_DOT_CLASS[state],
                     )}
                  />
               </button>
            );
         },
      }),
      columnHelper.display({
         id: 'actions',
         header: 'Harakatlar',
         meta: { align: 'right' },
         enableSorting: false,
         enableColumnFilter: false,
         size: 240,
         cell: ({ row }) => {
            const item = row.original;
            const productLabel = productLabelOf(item);

            return (
               <div className='flex justify-end gap-1'>
                  {canSendProductToTelegram && (
                     <OpenDialogButton
                        element={(props) => <Button {...props} />}
                        elementProps={{
                           ...buttonProps(<FaTelegramPlane />, 'success', 'icon'),
                           'aria-label': 'Telegramga yuborish',
                        }}
                        dialog={WarehouseSendTelegramModal}
                        dialogProps={{ item, productLabel: productLabel || `#${item.id}` }}
                     />
                  )}
                  {/* <OpenDialogButton
							element={(props) => <Button {...props} />}
							elementProps={{
								...buttonProps(<FaDollarSign />, 'warning', 'icon'),
								'aria-label': 'Hisob-kitob',
								disabled: !canWrite,
							}}
							dialog={WarehousePaymentModal}
							dialogProps={{ item }}
						/> */}
                  {canWrite && (
                     <OpenDialogButton
                        element={(props) => <Button {...props} />}
                        elementProps={{
                           ...buttonProps(<FaImages />, 'theme', 'icon'),
                           'aria-label': 'Rasmlar',
                        }}
                        dialog={WarehouseImagesModal}
                        dialogProps={{ item, productLabel: productLabel || `#${item.id}` }}
                     />
                  )}
                  {canWrite && canManageWarehouse && (
                     <Button
                        type='button'
                        size='icon'
                        title='Katalog statusi'
                        aria-label='Katalog statusi'
                        className='bg-linear-to-br from-[#f59e0b] to-[#ea580c] text-white ring-2 ring-amber-500/35 hover:brightness-90'
                        onClick={() => setPromoDialog({ mode: 'edit', item })}
                     >
                        <FaTag />
                     </Button>
                  )}
                  {canWrite && canManageWarehouse && (
                     <OpenDialogButton
                        element={(props) => <Button {...props} />}
                        elementProps={{
                           ...buttonProps(<FaEdit />, 'info', 'icon'),
                           'aria-label': 'Tahrirlash',
                        }}
                        dialog={WarehouseEditModal}
                        dialogProps={{ item }}
                     />
                  )}
                  {canWrite && canManageWarehouse && (
                     <OpenDialogButton
                        element={(props) => <Button {...props} />}
                        elementProps={{
                           ...buttonProps(<FaArchive />, 'danger', 'icon'),
                           'aria-label': 'Arxivlash',
                           title: 'Arxivlash',
                        }}
                        dialog={ArchiveModal}
                        dialogProps={{ resource: 'warehouse' as const, id: item.id, name: productLabel || `#${item.id}` }}
                     />
                  )}
               </div>
            );
         },
      }),
   ];

   return (
      <ArchiveSwitch
         archive={
            <ArchiveList<Warehouse>
               resource='warehouse'
               columns={[
                  { header: 'Model', value: (row) => row.brand_detail?.name ?? row.brand },
                  { header: 'Nomi', value: (row) => row.product_category_detail?.name ?? row.product_category },
                  { header: "O'lchami", value: (row) => formatNumber(row.size) },
                  { header: 'Tip', value: (row) => row.type_detail?.name ?? '' },
               ]}
            />
         }
      >
         <Panel
            title="Ro'yxat"
            actions={
               <>
                  {/* <Button
                     type='button'
                     variant={onlyConfirmed ? 'success' : 'warning'}
                     size='sm'
                     onClick={() => {
                        setOnlyConfirmed((v) => !v);
                        setPagination((p) => ({ ...p, pageIndex: 0 }));
                     }}
                  >
                     Tekshirildi {onlyConfirmed && '✓'}
                  </Button> */}
                  {canWrite && canManageWarehouse && (
                     <Link
                        to='/warehouse-prices/create'
                        className={buttonVariants({ variant: 'info', size: 'sm' })}
                     >
                        Qo'shish +
                     </Link>
                  )}
               </>
            }
            onReload={() => {
               refetch();
            }}
         >
            <DataTable
               columns={columns}
               data={results}
               getRowClassName={(row) => (row.count <= 0 ? 'bg-red-100 dark:bg-red-950/50' : undefined)}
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
               onColumnFiltersChange={(filters) => {
                  // A category only makes sense within its model, so changing the model resets it.
                  const nextBrand = filters.find((f) => f.id === 'brand')?.value as string | undefined;
                  setColumnFilters(nextBrand === brandFilter ? filters : filters.filter((f) => f.id !== 'product_category'));
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
               }}
               enablePagination
               enableGlobalFilter={false}
               enableColumnFilters
               enableColumnVisibility
               columnVisibilityKey='warehouse'
               enableSorting
               enableStriping
               isLoading={isLoading || isFetching}
               emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
               emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
            />
         </Panel>

         {promoDialog?.mode === 'info' && (
            <PromoInfoModal
               open
               setOpen={(open) => !open && setPromoDialog(null)}
               promo={promoDialog.item}
               productLabel={[
                  promoDialog.item.brand_detail?.name ?? brandNameById.get(promoDialog.item.brand),
                  promoDialog.item.product_category_detail?.name ?? categoryNameById.get(promoDialog.item.product_category),
                  `${formatNumber(promoDialog.item.size)} / ${promoDialog.item.type_detail?.name ?? '-'}`,
               ]
                  .filter(Boolean)
                  .join(' · ')}
               onEdit={
                  canWrite && canManageWarehouse
                     ? () => setPromoDialog({ mode: 'edit', item: promoDialog.item })
                     : undefined
               }
            />
         )}
         {promoDialog?.mode === 'edit' && (
            <WarehousePromoModal open setOpen={(open) => !open && setPromoDialog(null)} item={promoDialog.item} />
         )}
      </ArchiveSwitch>
   );
}
