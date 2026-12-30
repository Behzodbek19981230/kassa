import { createColumnHelper, type ColumnFiltersState, type PaginationState } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { FaCheck, FaCommentSlash, FaEdit, FaExclamationTriangle, FaExpand, FaPaperPlane, FaRedo, FaTrash } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
   Button,
   buttonProps,
   type ComboboxLoadParams,
   type ComboboxLoadResult,
   DataTable,
   Panel,
   Tooltip,
   useNotification,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import { useCurrentCompany } from '@/lib/company';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { clientService } from '@/services/client/client.service';
import { useReviewVozvratOrderMutation, useVozvratOrderListQuery } from '@/services/vozvrat/vozvrat.queries';
import type { VozvratOrderListItem } from '@/services/vozvrat/vozvrat.types';
import { userService } from '@/services/user/user.service';
import { SYSTEM_USER_PARAMS } from '@/services/user/user.types';
import ConfirmVozvratOrderModal from '@/pages/VozvratOrderHistoryPage/components/ConfirmVozvratOrderModal';
import ConfirmVozvratUpdateModal from '@/pages/VozvratOrderHistoryPage/components/ConfirmVozvratUpdateModal';
import DeleteVozvratOrderModal from '@/pages/VozvratOrderHistoryPage/components/DeleteVozvratOrderModal';
import DeleteReceiptsModal from '@/pages/TelegramReceiptsPage/components/DeleteReceiptsModal';
import { skippedBlockers } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import JobProgressModal from '@/pages/TelegramReceiptsPage/components/JobProgressModal';
import {
   ReceiptStatusCell,
   receiptStateFilterOptions,
   sendActionLabel,
} from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import ResendReceiptsModal from '@/pages/TelegramReceiptsPage/components/ResendReceiptsModal';
import SendReceiptsButton from '@/pages/TelegramReceiptsPage/components/SendReceiptsButton';
import { useTelegramReceiptStatusesQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import type {
   TelegramReceiptBlocker,
   TelegramReceiptJobResponse,
   TelegramReceiptRow,
   TelegramReceiptState,
} from '@/services/telegram-receipt/telegram-receipt.types';

const columnHelper = createColumnHelper<VozvratOrderListItem>();

const userLabel = (u: { username: string; first_name: string; last_name: string }) =>
   `${u.last_name} ${u.first_name}`.trim() || u.username;

export default function VozvratOrderHistoryPage() {
   const navigate = useNavigate();
   const { canWrite } = useCurrentCompany();
   const { canEditRecord, canDeleteRecord, isSuperAdmin, canSendTelegramReceipts, canReviewVozvrat, canConfirmVozvrat } =
      usePermissions();
   const { notify } = useNotification();
   const reviewMutation = useReviewVozvratOrderMutation();
   const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
   const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
   const [deletingItem, setDeletingItem] = useState<VozvratOrderListItem | null>(null);
   const [sendReceipt, setSendReceipt] = useState<TelegramReceiptRow | null>(null);
   const [deleteReceipt, setDeleteReceipt] = useState<TelegramReceiptRow | null>(null);
   const [job, setJob] = useState<{ id: number; date: string; blockers: TelegramReceiptBlocker[] } | null>(null);

   const clientFilter = columnFilters.find((f) => f.id === 'client')?.value as string | undefined;
   const createdByFilter = columnFilters.find((f) => f.id === 'created_by')?.value as string | undefined;

   const needsReviewFilter = columnFilters.some((f) => f.id === 'needs_review' && f.value === 'true');
   const telegramFilter = columnFilters.find((f) => f.id === 'telegram')?.value as TelegramReceiptState | undefined;

   const { data, isLoading, isFetching, isError, error, refetch } = useVozvratOrderListQuery({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      client: clientFilter ? Number(clientFilter) : undefined,
      created_by: createdByFilter ? Number(createdByFilter) : undefined,
      needs_review: needsReviewFilter || undefined,
      telegram_status: canSendTelegramReceipts && telegramFilter ? telegramFilter : undefined,
   });

   const results = useMemo(() => data?.results ?? [], [data]);
   const paginationMeta = data?.pagination;

   // The list response has no Telegram state: it is fetched for the vozvrats on this page. An unconfirmed vozvrat has
   // no receipt and is missing from the answer.
   const vozvratIds = useMemo(() => results.map((r) => r.id), [results]);
   const { data: telegramById, isLoading: telegramLoading } = useTelegramReceiptStatusesQuery(
      'vozvrat',
      vozvratIds,
      canSendTelegramReceipts,
   );

   const startJob = ({ job, skipped }: TelegramReceiptJobResponse, receipt: TelegramReceiptRow) =>
      setJob({ id: job.id, date: receipt.datetime.slice(0, 10), blockers: skippedBlockers(skipped) });

   async function handleReview(id: number) {
      try {
         await reviewMutation.mutateAsync(id);
         notify({ title: "Vozvrat ko'rib chiqildi" });
      } catch (err) {
         notify({ title: getApiErrorMessage(err, 'Xatolik yuz berdi') });
      }
   }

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
      ...(canConfirmVozvrat
         ? [
            columnHelper.accessor('confirmation', {
               header: 'Tasdiqlash',
               size: 130,
               enableColumnFilter: false,
               cell: (info) =>
                  info.getValue() ? (
                     <span className='text-ca-green'>Tasdiqlangan</span>
                  ) : (
                     <span className='text-ca-orange'>Tasdiqlanmagan</span>
                  ),
            }),
         ]
         : []),
      columnHelper.accessor('needs_review', {
         header: "Ko'rib chiqish",
         size: 150,
         cell: ({ row }) => {
            const item = row.original;
            if (item.needs_review) {
               if (!canReviewVozvrat || !canWrite) return <span className='text-ca-orange'>Ko'rib chiqilmagan</span>;
               return (
                  <Button
                     type='button'
                     variant='success'
                     size='xs'
                     loading={reviewMutation.isPending && reviewMutation.variables === item.id}
                     disabled={reviewMutation.isPending}
                     onClick={() => handleReview(item.id)}
                  >
                     Ko'rib chiqdim
                  </Button>
               );
            }
            if (!item.reviewed_at) return '—';
            return (
               <div>
                  {item.reviewed_by_detail && <div>{userLabel(item.reviewed_by_detail)}</div>}
                  <div className='text-[11px]'>{formatDateTime(item.reviewed_at)}</div>
               </div>
            );
         },
         meta: {
            filterVariant: 'select',
            filterOptions: [{ value: 'true', label: "Ko'rib chiqilmagan" }],
            filterPlaceholder: 'Barchasi',
         },
      }),
      ...(canSendTelegramReceipts
         ? [
            // An accessor (not a display column) so the column gets a filter; the filter goes to the API.
            columnHelper.accessor((row) => row.id, {
               id: 'telegram',
               header: 'Telegram',
               size: 140,
               cell: ({ row }) => (
                  <ReceiptStatusCell row={telegramById?.get(row.original.id)} loading={telegramLoading} />
               ),
               meta: {
                  filterVariant: 'select',
                  filterOptions: receiptStateFilterOptions,
                  filterPlaceholder: 'Barchasi',
               },
            }),
         ]
         : []),
      columnHelper.display({
         id: 'actions',
         header: 'Harakatlar',
         meta: { align: 'right' },
         enableColumnFilter: false,
         cell: ({ row }) => {
            const receipt = canSendTelegramReceipts ? telegramById?.get(row.original.id) : undefined;
            let sendLabel = 'Telegramga yuborish';
            if (receipt?.state === 'waiting') sendLabel = sendActionLabel(receipt.state);
            else if (receipt?.state === 'sent') sendLabel = 'Telegramga qayta yuborish';
            return (
               <div className='flex justify-end gap-1'>
                  {!row.original.confirmation && canConfirmVozvrat && canWrite && (
                     <Tooltip content='Tasdiqlash'>
                        <OpenDialogButton
                           element={(props) => <Button {...props} />}
                           elementProps={{
                              ...buttonProps(<FaCheck />, 'success', 'icon'),
                              'aria-label': 'Tasdiqlash',
                           }}
                           dialog={ConfirmVozvratOrderModal}
                           dialogProps={{ id: row.original.id }}
                        />
                     </Tooltip>
                  )}
                  {receipt && canWrite && (
                     <Tooltip content={receipt.can_send ? sendLabel : receipt.cannot_send_reason || receipt.waiting_reason || 'Chek navbatda'}>
                        <Button
                           type='button'
                           variant='primary'
                           size='icon'
                           aria-label={sendLabel}
                           disabled={!receipt.can_send}
                           onClick={() => setSendReceipt(receipt)}
                        >
                           {receipt.state === 'sent' ? <FaRedo /> : <FaPaperPlane />}
                        </Button>
                     </Tooltip>
                  )}
                  {receipt?.can_delete && canWrite && (
                     <Tooltip content="Telegramdan o'chirish">
                        <Button
                           type='button'
                           variant='purple'
                           size='icon'
                           aria-label="Telegramdan o'chirish"
                           onClick={() => setDeleteReceipt(receipt)}
                        >
                           <FaCommentSlash />
                        </Button>
                     </Tooltip>
                  )}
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

         <Panel
            title="Ro'yxat"
            actions={canSendTelegramReceipts && canWrite && <SendReceiptsButton defaultType='vozvrat' />}
            onReload={() => refetch()}
         >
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
         {sendReceipt && (
            <ResendReceiptsModal
               open
               setOpen={(open) => !open && setSendReceipt(null)}
               items={[sendReceipt]}
               withPreview
               onSent={(response) => startJob(response, sendReceipt)}
            />
         )}
         {deleteReceipt && (
            <DeleteReceiptsModal
               open
               setOpen={(open) => !open && setDeleteReceipt(null)}
               items={[deleteReceipt]}
               onStarted={(response) => startJob(response, deleteReceipt)}
            />
         )}
         {job && <JobProgressModal open setOpen={(open) => !open && setJob(null)} jobId={job.id} date={job.date} blockers={job.blockers} />}
      </>
   );
}
