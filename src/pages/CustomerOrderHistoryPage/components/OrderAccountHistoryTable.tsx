import DiscountValue from '@/components/DiscountValue';
import { createColumnHelper, type ColumnFiltersState, type PaginationState } from '@tanstack/react-table';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { FaCheck, FaClipboardCheck, FaEdit, FaExchangeAlt, FaExclamationTriangle, FaExpand, FaPaperPlane, FaPrint, FaTimesCircle, FaTrash, FaUserPlus } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
   Button,
   buttonProps,
   type ComboboxLoadParams,
   type ComboboxLoadResult,
   DataTable,
   Tooltip,
   useNotification,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { getApiErrorMessage, getApiErrorMessageAsync } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { clientService } from '@/services/client/client.service';
import { useOrderAccountHistoryGroupedListQuery } from '@/services/order-account-history/order-account-history.queries';
import { orderAccountHistoryService } from '@/services/order-account-history/order-account-history.service';
import type { OrderAccountHistoryGroupedItem } from '@/services/order-account-history/order-account-history.types';
import { useUserListQuery } from '@/services/user/user.queries';
import { SYSTEM_USER_PARAMS } from '@/services/user/user.types';
import { userService } from '@/services/user/user.service';
import AssignOrderEmployeesModal from '@/pages/CustomerOrderHistoryPage/components/AssignOrderEmployeesModal';
import ConfirmOrderUpdateModal from '@/pages/CustomerOrderHistoryPage/components/ConfirmOrderUpdateModal';
import OrderDraftDeleteModal from '@/pages/CustomerOrderHistoryPage/components/OrderDraftDeleteModal';
import OrderHardDeleteModal from '@/pages/CustomerOrderHistoryPage/components/OrderHardDeleteModal';
import TypeSkladReadyModal from '@/pages/CustomerOrderHistoryPage/components/TypeSkladReadyModal';
import {
   ReceiptStatusCell,
   receiptStateFilterOptions,
} from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useSendReceiptNow } from '@/pages/TelegramReceiptsPage/components/useSendReceiptNow';
import { useTelegramReceiptStatusesQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import type { TelegramReceiptState } from '@/services/telegram-receipt/telegram-receipt.types';
import { cn } from '@/lib/utils';

type GroupedOrderAccountHistoryItem = OrderAccountHistoryGroupedItem & {
   _no: number;
   _dateLabel: string;
   _groupId: number;
};

const columnHelper = createColumnHelper<GroupedOrderAccountHistoryItem>();

const userLabel = (u: { username: string; first_name: string; last_name: string }) =>
   `${u.last_name} ${u.first_name}`.trim() || u.username;

function formatDateTime(value: string) {
   const d = new Date(value);
   if (Number.isNaN(d.getTime())) return value;
   const date = d.toLocaleDateString('ru-RU');
   const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
   return `${date} ${time}`;
}

/** A price cell: null is a hidden amount (someone else's order), never 0. */
function money(value: string | number | null | undefined, format: (value: string | number) => ReactNode) {
   return value == null ? '—' : format(value);
}

interface OrderAccountHistoryTableProps {
   isDebtorOnly: boolean;
   canWrite: boolean;
   onRefetchReady?: (refetch: () => void) => void;
}

export default function OrderAccountHistoryTable({
   isDebtorOnly,
   canWrite,
   onRefetchReady,
}: OrderAccountHistoryTableProps) {
   const navigate = useNavigate();
   const { notify } = useNotification();
   const [printingId, setPrintingId] = useState<number | null>(null);
   const {
      canEditRecord,
      canDeleteRecord,
      isSuperAdmin,
      orderStaffIsSklad,
      canSendTelegramReceipts,
   } = usePermissions();
   // "Telegram" column: on "Buyurtmalar" only (not "Mijozdan qarzdorlik").
   const showTelegram = canSendTelegramReceipts && !isDebtorOnly;

   const { sendNow, dialogs: sendNowDialogs } = useSendReceiptNow();

   const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
   const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

   // Kept here rather than in the row, so a list refetch doesn't close the modal.
   const [assignOrder, setAssignOrder] = useState<{ item: OrderAccountHistoryGroupedItem; isSklad: boolean } | null>(null);

   const clientFilter = columnFilters.find((f) => f.id === 'client')?.value as string | undefined;
   const createdByFilter = columnFilters.find((f) => f.id === 'created_by')?.value as string | undefined;
   const telegramFilter = columnFilters.find((f) => f.id === 'telegram')?.value as TelegramReceiptState | undefined;

   const { data, isLoading, isFetching, isError, error, refetch } = useOrderAccountHistoryGroupedListQuery({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      client: clientFilter ? Number(clientFilter) : undefined,
      created_by: createdByFilter ? Number(createdByFilter) : undefined,
      is_debtor: isDebtorOnly ? true : undefined,
      telegram_status: showTelegram && telegramFilter ? telegramFilter : undefined,
   });

   useEffect(() => {
      onRefetchReady?.(refetch);
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [refetch]);

   const paginationMeta = data?.pagination;

   const results: GroupedOrderAccountHistoryItem[] = useMemo(
      () =>
         (data?.results.groups ?? []).flatMap((group, groupIndex) =>
            group.items.map((item, index) => ({
               ...item,
               _no: group.count - index,
               _dateLabel: group.date_label,
               _groupId: groupIndex,
            })),
         ),
      [data],
   );

   // The list response has no Telegram state: it is fetched for the orders on this page.
   const orderIds = useMemo(() => results.map((r) => r.id), [results]);
   const { data: telegramById, isLoading: telegramLoading } = useTelegramReceiptStatusesQuery(
      'order',
      orderIds,
      showTelegram,
   );

   const { data: userData } = useUserListQuery({ ...SYSTEM_USER_PARAMS, limit: 100 });
   const userLabelById = new Map((userData?.results ?? []).map((u) => [u.id, userLabel(u)]));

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

   /** Someone else's order: the list to collect it by, without prices. */
   async function handlePrintSklad(orderId: number, url: string) {
      const tab = openPendingTab();
      setPrintingId(orderId);
      try {
         loadBlobIntoTab(await orderAccountHistoryService.printByUrl(url), tab);
      } catch (err) {
         tab?.close();
         notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
      } finally {
         setPrintingId(null);
      }
   }

   const columns = [
      columnHelper.display({
         id: 'no',
         header: '№',
         size: 40,
         enableColumnFilter: false,
         cell: ({ row }) => row.original._no,
         meta: {
            excludeRowHighlight: true,
         },
      }),
      columnHelper.accessor('date', {
         header: 'Sana',
         size: 100,
         enableColumnFilter: false,
         cell: ({ row }) => (
            <span
               className={cn(
                  'font-semibold',
                  row.original.update_status === 2 ? 'text-ca-orange' : 'text-ca-heading',
               )}
            >
               {row.original._dateLabel}
            </span>
         ),
         meta: {
            rowSpanGroupKey: (row) => row._groupId,
            excludeRowHighlight: true,
         },
      }),
      columnHelper.accessor('client', {
         header: 'Mijoz',
         cell: (info) => (
            <span className='inline-flex items-center gap-1.5'>
               {info.row.original.client_name ?? info.getValue()}
               {!!info.row.original.is_debtor && (
                  <Tooltip content='Berilgan sonda tafovut'>
                     <FaTimesCircle className='text-ca-red' />
                  </Tooltip>
               )}
               {info.row.original.is_price_diff && (
                  <Tooltip content='Narxlarda tafovut'>
                     <FaExclamationTriangle className='text-ca-orange' />
                  </Tooltip>
               )}
            </span>
         ),
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadClientOptions,
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('created_by', {
         header: 'Kim buyurtma oldi',
         cell: (info) => {
            const detail = info.row.original.created_by_detail;
            return detail ? userLabel(detail) : (info.row.original.created_by_name ?? userLabelById.get(info.getValue()) ?? '');
         },
         meta: {
            filterVariant: 'select',
            filterLoadOptions: loadUserOptions,
            filterPlaceholder: 'Barchasi',
         },
      }),
      columnHelper.accessor('all_product_sum', {
         header: "To'lanadigan summa ($)",
         size: 150,
         enableColumnFilter: false,
         cell: (info) => money(info.getValue(), (v) => formatNumber(v, 2)),
      }),
      columnHelper.accessor('all_summ_dollar', {
         id: 'paid_summa',
         header: "To'langan summa ($)",
         size: 150,
         enableColumnFilter: false,
         cell: (info) => money(info.getValue(), (v) => `${formatNumber(v, 2)} $`),
      }),
      columnHelper.accessor('discount_amount', {
         header: 'Chegirma',
         size: 120,
         enableColumnFilter: false,
         // null: hidden from this user (money() shows that); 0: no discount.
         cell: (info) => money(info.getValue(), () => <DiscountValue item={info.row.original} />),
      }),
      columnHelper.display({
         id: 'zdacha',
         header: 'Qaytim',
         size: 150,
         enableColumnFilter: false,
         cell: ({ row }) =>
            money(
               row.original.zdacha_sum ?? row.original.zdacha_dollar,
               () => `${formatNumber(row.original.zdacha_sum)} so'm / ${formatNumber(row.original.zdacha_dollar, 2)} $`,
            ),
      }),
      columnHelper.accessor('total_debt_today', {
         header: 'Bugungi qarz ($)',
         size: 130,
         enableColumnFilter: false,
         cell: (info) => money(info.getValue(), (v) => formatNumber(v, 2)),
      }),
      columnHelper.accessor('client_total_debt', {
         header: 'Umumiy qolgan qarz ($)',
         size: 160,
         enableColumnFilter: false,
         cell: (info) => {
            if (info.getValue() == null) return '—';
            const value = Number(info.getValue()) || 0;
            return (
               <span className={value > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
                  {formatNumber(value, 2)} $
               </span>
            );
         },
      }),
      ...(isSuperAdmin
         ? [
            columnHelper.accessor('all_profit_dollar', {
               header: 'Jami foyda ($)',
               size: 130,
               enableColumnFilter: false,
               cell: (info) => money(info.getValue(), (v) => formatNumber(v, 2)),
            }),
         ]
         : []),
      columnHelper.accessor('created_time', {
         header: 'Yaratilgan vaqt',
         size: 140,
         enableColumnFilter: false,
         cell: (info) => <span className=''>{formatDateTime(info.getValue())}</span>,
      }),
      columnHelper.display({
         id: 'status',
         header: 'Buyurtma holati',
         size: 130,
         enableColumnFilter: false,
         cell: ({ row }) => {
            const parts = row.original.status_order_parts ?? [];
            if (parts.length === 0) return <span className='text-ca-orange'>{row.original.status_order_label}</span>;
            return (
               <span>
                  {parts.map((part, index) => (
                     <span key={part.type_sklad}>
                        {index > 0 && <span className='text-ca-orange'>, </span>}
                        <span className={part.status_key === 'ready' ? 'text-ca-green' : 'text-ca-orange'}>
                           {part.type_sklad_name}: {part.text}
                        </span>
                     </span>
                  ))}
               </span>
            );
         },
      }),
      ...(orderStaffIsSklad !== null
         ? [
            columnHelper.display({
               id: 'employees',
               header: 'Biriktirilgan hodim',
               size: 160,
               enableColumnFilter: false,
               cell: ({ row }) => {
                  // Each role works with one part of the order: Sklad Manager the sklad's, the others the store's.
                  const item = row.original;
                  const employees = (orderStaffIsSklad ? item.employees : item.shop_employees) ?? [];
                  const canAssign = orderStaffIsSklad ? item.can_assign_employees : item.can_assign_shop_employees;
                  if (employees.length > 0) {
                     return employees.map((employee) => (
                        <div key={employee.id} title={employee.message_state_display ?? undefined}>
                           {employee.name}
                           {employee.is_archived && <span className='text-ca-orange'> (arxivda)</span>}
                        </div>
                     ));
                  }
                  return canAssign && <span className='text-ca-orange'>Biriktirilmagan</span>;
               },
            }),
         ]
         : []),
      ...(isSuperAdmin
         ? [
            columnHelper.display({
               id: 'keshbek',
               header: 'Keshbek ($)',
               size: 110,
               enableColumnFilter: false,
               cell: ({ row }) => (
                  <span className='font-semibold text-ca-green'>
                     {formatNumber(row.original.client_detail?.keshbek ?? 0, 2)} $
                  </span>
               ),
            }),
         ]
         : []),
      ...(showTelegram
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
         size: isDebtorOnly ? (orderStaffIsSklad !== null ? 130 : 90) : 260,
         cell: ({ row }) => {
            const item = row.original;
            const parts = item.status_order_parts ?? [];
            // What the user may do with a part is decided by the server, whatever their role.
            const canMarkReady = parts.some((p) => p.can_mark_ready || p.needs_employee);
            const hasPartAction = canMarkReady || parts.some((p) => p.can_reopen);
            const partActionLabel = canMarkReady ? 'Tayyorlanganini tasdiqlash' : 'Jarayonga qaytarish';
            const skladEmployees = item.employees ?? [];
            const shopEmployees = item.shop_employees ?? [];
            const assignActions = [
               { isSklad: true, canAssign: item.can_assign_employees, isAssigned: skladEmployees.length > 0 },
               { isSklad: false, canAssign: item.can_assign_shop_employees, isAssigned: shopEmployees.length > 0 },
            ].filter((action) => action.canAssign);
            // Ready/update-confirm actions are hidden until the order itself is confirmed.
            const isConfirmed = Boolean(item.order_account_status);
            const canView = item.can_view !== false;
            const receipt = showTelegram ? telegramById?.get(item.id) : undefined;
            const printSkladUrl = item.actions?.print_sklad_url;
            return (
               <div className='flex justify-end gap-1'>
                  {receipt?.state === 'waiting' && receipt.can_send && canWrite && (
                     <Tooltip content='Hozir yuborish'>
                        <Button
                           type='button'
                           variant='primary'
                           size='icon'
                           aria-label='Hozir yuborish'
                           onClick={() => sendNow(receipt)}
                        >
                           <FaPaperPlane />
                        </Button>
                     </Tooltip>
                  )}
                  {canWrite &&
                     assignActions.map(({ isSklad, isAssigned }) => {
                        const label = isAssigned ? 'Hodimni almashtirish' : 'Hodimga biriktirish';
                        return (
                           <Tooltip key={String(isSklad)} content={label}>
                              <Button
                                 type='button'
                                 variant='purple'
                                 size='icon'
                                 aria-label={label}
                                 onClick={() => setAssignOrder({ item, isSklad })}
                              >
                                 {isAssigned ? <FaExchangeAlt /> : <FaUserPlus />}
                              </Button>
                           </Tooltip>
                        );
                     })}
                  {isConfirmed && hasPartAction && canWrite && (
                     <Tooltip content={partActionLabel}>
                        <OpenDialogButton
                           element={(props) => <Button {...props} />}
                           elementProps={{
                              ...buttonProps(<FaClipboardCheck />, 'success', 'icon'),
                              'aria-label': partActionLabel,
                           }}
                           dialog={TypeSkladReadyModal}
                           dialogProps={{
                              orderId: item.id,
                              parts,
                              skladEmployees: skladEmployees.map((e) => e.name),
                              shopEmployees: shopEmployees.map((e) => e.name),
                           }}
                        />
                     </Tooltip>
                  )}
                  {isConfirmed && item.update_status === 1 && canWrite && isSuperAdmin && (
                     <Tooltip content="Buyurtma o'zgartirilgan, tasdiqlash uchun bosing">
                        <OpenDialogButton
                           element={(props) => <Button {...props} />}
                           elementProps={{
                              ...buttonProps(<FaCheck />, 'warning', 'icon'),
                              'aria-label': "O'zgarishni tasdiqlash",
                           }}
                           dialog={ConfirmOrderUpdateModal}
                           dialogProps={{ id: item.id }}
                        />
                     </Tooltip>
                  )}
                  {!isDebtorOnly && canWrite && canEditRecord(item) && (
                     <Button
                        type='button'
                        variant='info'
                        size='icon'
                        aria-label='Tahrirlash'
                        onClick={() => navigate(`/customer-order-history/${item.id}/edit`)}
                     >
                        <FaEdit />
                     </Button>
                  )}
                  {canView ? (
                     <Button
                        type='button'
                        variant='default'
                        size='icon'
                        aria-label='Batafsil'
                        onClick={() => navigate(`/customer-order-history/${item.id}`)}
                     >
                        <FaExpand />
                     </Button>
                  ) : (
                     printSkladUrl && (
                        <Tooltip content="Yig'ish ro'yxati (narxsiz)">
                           <Button
                              type='button'
                              variant='primary'
                              size='icon'
                              aria-label="Yig'ish ro'yxati"
                              disabled={printingId === item.id}
                              onClick={() => handlePrintSklad(item.id, printSkladUrl)}
                           >
                              <FaPrint />
                           </Button>
                        </Tooltip>
                     )
                  )}
                  {!isDebtorOnly && canWrite && canDeleteRecord(item) && (
                     <>
                        <OpenDialogButton
                           element={(props) => <Button {...props} />}
                           elementProps={{
                              ...buttonProps(<FaTrash />, 'danger', 'icon'),
                              'aria-label': 'Draftga olish',
                           }}
                           dialog={OrderDraftDeleteModal}
                           dialogProps={{ id: item.id, clientName: item.client_name }}
                        />
                        {/* <OpenDialogButton
									element={(props) => <Button {...props} />}
									elementProps={{
										...buttonProps(<FaTrash />, 'danger', 'icon'),
										'aria-label': "Batamom o'chirish",
										disabled: !canWrite,
									}}
									dialog={OrderHardDeleteModal}
									dialogProps={{ id: item.id, clientName: item.client_name }}
								/> */}
                     </>
                  )}
               </div>
            );
         },
      }),
   ];

   return (
      <div>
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
            getRowClassName={(row) => {
               // Unconfirmed orders take precedence over every other row background (stripe, hover, update status).
               if (!row.order_account_status) return 'bg-ca-red/20!';
               if (row.update_status === 1) return 'bg-ca-orange/10';
               return undefined;
            }}
            enablePagination
            enableSorting={false}
            enableGlobalFilter={false}
            enableColumnFilters={true}
            enableColumnVisibility
            columnVisibilityKey='order-account-history'
            enableStriping
            isLoading={isLoading || isFetching}
            emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
            emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
         />
         {sendNowDialogs}
         {assignOrder && (
            <AssignOrderEmployeesModal
               order={assignOrder.item}
               isSklad={assignOrder.isSklad}
               onClose={() => setAssignOrder(null)}
            />
         )}
      </div>
   );
}
