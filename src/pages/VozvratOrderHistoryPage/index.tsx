import { createColumnHelper, type ColumnFiltersState, type PaginationState } from '@tanstack/react-table';
import { useState } from 'react';
import { FaCheck, FaEdit, FaExclamationTriangle, FaExpand, FaTrash } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
   Button,
   buttonProps,
   type ComboboxLoadParams,
   type ComboboxLoadResult,
   DataTable,
   Panel,
   Tooltip,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { clientService } from '@/services/client/client.service';
import { useVozvratOrderListQuery } from '@/services/vozvrat/vozvrat.queries';
import type { VozvratOrderListItem } from '@/services/vozvrat/vozvrat.types';
import { userService } from '@/services/user/user.service';
import { SYSTEM_USER_PARAMS } from '@/services/user/user.types';
import ConfirmVozvratUpdateModal from '@/pages/VozvratOrderHistoryPage/components/ConfirmVozvratUpdateModal';
import DeleteVozvratOrderModal from '@/pages/VozvratOrderHistoryPage/components/DeleteVozvratOrderModal';

const columnHelper = createColumnHelper<VozvratOrderListItem>();

const userLabel = (u: { username: string; first_name: string; last_name: string }) =>
   `${u.last_name} ${u.first_name}`.trim() || u.username;

export default function VozvratOrderHistoryPage() {
   const navigate = useNavigate();
   const { canWrite } = useCurrentCompany();
   const { canEditRecord, canDeleteRecord, isSuperAdmin } = usePermissions();
   const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
   const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
   const [deletingItem, setDeletingItem] = useState<VozvratOrderListItem | null>(null);

   const clientFilter = columnFilters.find((f) => f.id === 'client')?.value as string | undefined;
   const createdByFilter = columnFilters.find((f) => f.id === 'created_by')?.value as string | undefined;

   const { data, isLoading, isFetching, isError, error, refetch } = useVozvratOrderListQuery({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      client: clientFilter ? Number(clientFilter) : undefined,
      created_by: createdByFilter ? Number(createdByFilter) : undefined,
   });

   const results = data?.results ?? [];
   const paginationMeta = data?.pagination;

   const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      const result = await clientService.list({ search: search || undefined, page, limit: 20 });
      return {
         options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const loadUserOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      const result = await userService.list({ ...SYSTEM_USER_PARAMS, search: search || undefined, page, limit: 20 });
      return {
         options: result.results.map((u) => ({ value: String(u.id), label: userLabel(u) })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const columns = [
      columnHelper.accessor('client', {
         header: 'Mijoz',
         cell: (info) => info.row.original.client_detail?.fio ?? '',
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadClientOptions,
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('created_by', {
         header: 'Xodim',
         cell: (info) => {
            const detail = info.row.original.created_by_detail;
            return detail ? userLabel(detail) : '';
         },
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadUserOptions,
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('product_summ_dollar', {
         header: 'Qaytgan mahsulot summasi ($)',
         enableColumnFilter: false,
         cell: (info) => `${formatNumber(info.getValue(), 2)} $`,
      }),
      columnHelper.accessor('all_summ_dollar', {
         header: 'Mijozga qaytarilgan summa ($)',
         enableColumnFilter: false,
         cell: (info) => `${formatNumber(info.getValue(), 2)} $`,
      }),
      columnHelper.accessor('total_debt', {
         header: 'Umumiy qarz ($)',
         enableColumnFilter: false,
         cell: (info) => {
            const value = Number(info.getValue()) || 0;
            return (
               <span className={value > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
                  {formatNumber(value, 2)} $
               </span>
            );
         },
      }),
      columnHelper.accessor('date', {
         header: 'Sana',
         enableColumnFilter: false,

      }),
      columnHelper.accessor('comment', {
         header: 'Izoh',
         enableColumnFilter: false,
      }),
      columnHelper.display({
         id: 'actions',
         header: 'Harakatlar',
         meta: { align: 'right' },
         enableColumnFilter: false,
         cell: ({ row }) => {
            return (
               <div className='flex justify-end gap-1'>
                  {row.original.update_status === 2 && canWrite && isSuperAdmin && (
                     <Tooltip content="Vozvrat o'zgartirilgan, tasdiqlash uchun bosing">
                        <OpenDialogButton
                           element={(props) => <Button {...props} />}
                           elementProps={{
                              ...buttonProps(<FaCheck />, 'success', 'icon'),
                              'aria-label': "O'zgarishni tasdiqlash",
                           }}
                           dialog={ConfirmVozvratUpdateModal}
                           dialogProps={{ id: row.original.id }}
                        />
                     </Tooltip>
                  )}
                  {canWrite && canEditRecord(row.original) && (
                     <Button
                        type='button'
                        variant='warning'
                        size='icon'
                        aria-label='Tahrirlash'
                        onClick={() => navigate(`/vozvrat-order-history/${row.original.id}/edit`)}
                     >
                        <FaEdit />
                     </Button>
                  )}
                  <Button
                     type='button'
                     variant='info'
                     size='icon'
                     aria-label='Batafsil'
                     onClick={() => navigate(`/vozvrat-order-history/${row.original.id}`)}
                  >
                     <FaExpand />
                  </Button>
                  {canWrite && canDeleteRecord(row.original) && (
                     <Button
                        type='button'
                        variant='danger'
                        size='icon'
                        aria-label="O'chirish"
                        onClick={() => setDeletingItem(row.original)}
                     >
                        <FaTrash />
                     </Button>
                  )}
               </div>
            );
         },
      }),
   ];

   return (
      <>

         <Panel title="Ro'yxat" onReload={() => refetch()}>
            <DataTable
               columns={columns}
               data={results}
               manualPagination
               manualFiltering
               pageCount={paginationMeta?.lastPage ?? -1}
               totalRows={paginationMeta?.total}
               pagination={pagination}
               onPaginationChange={setPagination}
               columnFilters={columnFilters}
               onColumnFiltersChange={(filters) => {
                  setColumnFilters(filters);
                  setPagination((p) => ({ ...p, pageIndex: 0 }));
               }}
               getRowClassName={(row) => (isSuperAdmin && row.update_status === 2 ? 'bg-ca-orange/10' : undefined)}
               enablePagination
               enableSorting={false}
               enableGlobalFilter={false}
               enableColumnFilters
               enableColumnVisibility
               columnVisibilityKey='vozvrat-order-history'
               enableStriping
               isLoading={isLoading || isFetching}
               emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : 'Hech nima topilmadi.'}
               emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
            />
         </Panel>

         {deletingItem && (
            <DeleteVozvratOrderModal
               open={Boolean(deletingItem)}
               setOpen={(open) => !open && setDeletingItem(null)}
               item={deletingItem}
            />
         )}
      </>
   );
}
