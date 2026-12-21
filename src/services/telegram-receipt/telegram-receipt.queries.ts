import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { telegramReceiptService } from '@/services/telegram-receipt/telegram-receipt.service'
import type {
  TelegramReceiptDayListParams,
  TelegramReceiptListParams,
  TelegramReceiptRef,
  TelegramReceiptSendPayload,
} from '@/services/telegram-receipt/telegram-receipt.types'

const telegramReceiptKeys = {
  all: ['telegram-receipts'] as const,
  list: (params?: TelegramReceiptListParams) => ['telegram-receipts', 'list', params] as const,
  days: (params?: TelegramReceiptDayListParams) => ['telegram-receipts', 'days', params] as const,
  preview: (ref?: TelegramReceiptRef | null) => ['telegram-receipts', 'preview', ref] as const,
  detail: (ref?: TelegramReceiptRef | null) => ['telegram-receipts', 'detail', ref] as const,
  batch: (id: number) => ['telegram-receipts', 'batch', id] as const,
}

/** The order and debt-payment lists show each row's Telegram state, so they are refreshed too. */
function invalidateReceiptViews(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: telegramReceiptKeys.all })
  queryClient.invalidateQueries({ queryKey: ['order-account-history'] })
  queryClient.invalidateQueries({ queryKey: ['debt-repayments'] })
}

export function useTelegramReceiptListQuery(params: TelegramReceiptListParams, enabled = true) {
  return useQuery({
    queryKey: telegramReceiptKeys.list(params),
    queryFn: () => telegramReceiptService.list(params),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useTelegramReceiptDaysQuery(params: TelegramReceiptDayListParams) {
  return useQuery({
    queryKey: telegramReceiptKeys.days(params),
    queryFn: () => telegramReceiptService.listDays(params),
    placeholderData: (prev) => prev,
  })
}

export function useTelegramReceiptPreviewQuery(ref: TelegramReceiptRef | null) {
  return useQuery({
    queryKey: telegramReceiptKeys.preview(ref),
    queryFn: () => telegramReceiptService.preview(ref as TelegramReceiptRef),
    enabled: !!ref,
  })
}

export function useTelegramReceiptDetailQuery(ref: TelegramReceiptRef | null) {
  return useQuery({
    queryKey: telegramReceiptKeys.detail(ref),
    queryFn: () => telegramReceiptService.detail(ref as TelegramReceiptRef),
    enabled: !!ref,
  })
}

/** Polls a batch every 2 seconds until it is finished or stopped. */
export function useTelegramReceiptBatchQuery(id: number | null) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: telegramReceiptKeys.batch(id ?? 0),
    queryFn: async () => {
      const batch = await telegramReceiptService.getBatch(id as number)
      if (batch.status !== 'processing') invalidateReceiptViews(queryClient)
      return batch
    },
    enabled: id != null,
    refetchInterval: (query) => (query.state.data?.status === 'processing' ? 2000 : false),
  })
}

export function useSendTelegramReceiptsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: TelegramReceiptSendPayload) => telegramReceiptService.send(payload),
    onSuccess: (batch) => {
      queryClient.setQueryData(telegramReceiptKeys.batch(batch.id), batch)
      invalidateReceiptViews(queryClient)
    },
  })
}

export function useCancelTelegramReceiptBatchMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => telegramReceiptService.cancelBatch(id),
    onSuccess: (batch) => {
      queryClient.setQueryData(telegramReceiptKeys.batch(batch.id), batch)
      invalidateReceiptViews(queryClient)
    },
  })
}

export function useDeleteTelegramReceiptsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items: TelegramReceiptRef[]) => telegramReceiptService.remove(items),
    onSuccess: () => invalidateReceiptViews(queryClient),
  })
}
