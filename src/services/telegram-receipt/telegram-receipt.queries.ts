import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { telegramReceiptService } from '@/services/telegram-receipt/telegram-receipt.service'
import type {
  TelegramReceiptDatesParams,
  TelegramReceiptDeletePayload,
  TelegramReceiptListParams,
  TelegramReceiptRef,
  TelegramReceiptRow,
  TelegramReceiptSendPayload,
  TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types'

const telegramReceiptKeys = {
  all: ['telegram-receipts'] as const,
  dates: (params?: TelegramReceiptDatesParams) => ['telegram-receipts', 'dates', params] as const,
  list: (params?: TelegramReceiptListParams) => ['telegram-receipts', 'list', params] as const,
  statuses: (type: TelegramReceiptType, ids: number[]) => ['telegram-receipts', 'statuses', type, ids] as const,
  detail: (ref?: TelegramReceiptRef | null) => ['telegram-receipts', 'detail', ref] as const,
  preview: (ref?: TelegramReceiptRef | null) => ['telegram-receipts', 'preview', ref] as const,
  job: (id: number) => ['telegram-receipts', 'job', id] as const,
  activeJobs: ['telegram-receipts', 'active-jobs'] as const,
}

/** States that change on their own (a job is working on them), so views showing them are polled. */
const MOVING_STATES = new Set(['queued', 'deleting'])
const hasMovingRows = (rows?: TelegramReceiptRow[]) => !!rows?.some((r) => MOVING_STATES.has(r.state))

function invalidateReceiptViews(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: telegramReceiptKeys.all })
}

/** How long the server needs to queue and send a receipt by itself after a record is saved. */
const AUTO_SEND_DELAY_MS = 4000

/**
 * For after an order, debt payment or vozvrat changes. The server messages the client by itself: a new receipt when the
 * company's `receipt_send_mode` is not `manual`, and in any mode the edit or final deletion of a record whose receipt the
 * client already has (moving it to the cart and back sends nothing).
 * So nothing is asked or sent from here; the "Telegram" columns are read again now and once more when the message has
 * had time to go out.
 */
export function refreshReceiptStatuses(queryClient: QueryClient) {
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...telegramReceiptKeys.all, 'statuses'] })
  refresh()
  setTimeout(refresh, AUTO_SEND_DELAY_MS)
}

export function useTelegramReceiptDatesQuery(params: TelegramReceiptDatesParams) {
  return useQuery({
    queryKey: telegramReceiptKeys.dates(params),
    queryFn: () => telegramReceiptService.listDates(params),
    placeholderData: (prev) => prev,
  })
}

export function useTelegramReceiptListQuery(params: TelegramReceiptListParams, enabled = true) {
  return useQuery({
    queryKey: telegramReceiptKeys.list(params),
    queryFn: () => telegramReceiptService.list(params),
    placeholderData: (prev) => prev,
    enabled: enabled && (!!params.date || !!params.client),
    refetchInterval: (query) => (hasMovingRows(query.state.data?.results) ? 3000 : false),
  })
}

/** Telegram state of the rows on a list page, by order / debt-payment / vozvrat id. */
export function useTelegramReceiptStatusesQuery(type: TelegramReceiptType, ids: number[], enabled = true) {
  return useQuery({
    queryKey: telegramReceiptKeys.statuses(type, ids),
    queryFn: () => telegramReceiptService.statuses(type, ids),
    select: (rows) => new Map(rows.map((row) => [row.id, row])),
    enabled: enabled && ids.length > 0,
    placeholderData: (prev) => prev,
    refetchInterval: (query) => (hasMovingRows(query.state.data) ? 3000 : false),
  })
}

export function useTelegramReceiptDetailQuery(ref: TelegramReceiptRef | null) {
  return useQuery({
    queryKey: telegramReceiptKeys.detail(ref),
    queryFn: () => telegramReceiptService.detail(ref as TelegramReceiptRef),
    enabled: !!ref,
  })
}

export function useTelegramReceiptPreviewQuery(ref: TelegramReceiptRef | null) {
  return useQuery({
    queryKey: telegramReceiptKeys.preview(ref),
    queryFn: () => telegramReceiptService.preview(ref as TelegramReceiptRef),
    enabled: !!ref,
    staleTime: 30_000,
  })
}

/** Polls a job every 1.5 seconds while it runs; once it stops, every receipt view is refreshed. */
export function useTelegramReceiptJobQuery(id: number | null) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: telegramReceiptKeys.job(id ?? 0),
    queryFn: async () => {
      const data = await telegramReceiptService.getJob(id as number)
      if (data.job.status !== 'running') {
        queryClient.invalidateQueries({
          queryKey: telegramReceiptKeys.all,
          predicate: (q) => q.queryKey[1] !== 'job',
        })
      }
      return data
    },
    enabled: id != null,
    refetchInterval: (query) => (query.state.data?.job.status === 'running' ? 1500 : false),
  })
}

export function useActiveTelegramReceiptJobsQuery(enabled: boolean) {
  return useQuery({
    queryKey: telegramReceiptKeys.activeJobs,
    queryFn: () => telegramReceiptService.activeJobs(),
    enabled,
    refetchInterval: (query) => (query.state.data?.some((j) => j.status === 'running') ? 3000 : false),
  })
}

export function useSendTelegramReceiptsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: TelegramReceiptSendPayload) => telegramReceiptService.send(payload),
    onSuccess: () => invalidateReceiptViews(queryClient),
  })
}

export function useDeleteTelegramReceiptsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: TelegramReceiptDeletePayload) => telegramReceiptService.remove(payload),
    onSuccess: () => invalidateReceiptViews(queryClient),
  })
}

export function useStopTelegramReceiptJobMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => telegramReceiptService.stopJob(id),
    onSuccess: () => invalidateReceiptViews(queryClient),
  })
}
