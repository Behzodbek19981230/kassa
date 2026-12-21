import { apiClient } from '@/services/api/client'
import type {
  TelegramReceiptBatch,
  TelegramReceiptDayListParams,
  TelegramReceiptDayListResponse,
  TelegramReceiptDeleteResponse,
  TelegramReceiptDetail,
  TelegramReceiptListParams,
  TelegramReceiptListResponse,
  TelegramReceiptPreview,
  TelegramReceiptRef,
  TelegramReceiptSendPayload,
} from '@/services/telegram-receipt/telegram-receipt.types'

/** Sending order / debt-payment receipts to clients through the Telegram bot. */
export const telegramReceiptService = {
  /** Receipts of one day (with their Telegram state), for the send modal and a day's list. */
  list: async (params?: TelegramReceiptListParams) => {
    const { data } = await apiClient.get<TelegramReceiptListResponse>('/telegram/receipts/', { params })
    return data
  },
  /** Per-day totals for the "Telegram yuborishlar" tab. */
  listDays: async (params?: TelegramReceiptDayListParams) => {
    const { data } = await apiClient.get<TelegramReceiptDayListResponse>('/telegram/receipts/days/', { params })
    return data
  },
  /** What the client receives: the receipt image and its caption, built from current data. */
  preview: async (ref: TelegramReceiptRef) => {
    const { data } = await apiClient.get<TelegramReceiptPreview>('/telegram/receipts/preview/', { params: ref })
    return data
  },
  detail: async (ref: TelegramReceiptRef) => {
    const { data } = await apiClient.get<TelegramReceiptDetail>('/telegram/receipts/detail/', { params: ref })
    return data
  },
  /** Queues the receipts for sending (also used to resend); the batch is then polled for progress. */
  send: async (payload: TelegramReceiptSendPayload) => {
    const { data } = await apiClient.post<TelegramReceiptBatch>('/telegram/receipts/send/', payload)
    return data
  },
  getBatch: async (id: number) => {
    const { data } = await apiClient.get<TelegramReceiptBatch>(`/telegram/receipts/batches/${id}/`)
    return data
  },
  /** Stops a batch: receipts still waiting are not sent, the ones already sent stay. */
  cancelBatch: async (id: number) => {
    const { data } = await apiClient.post<TelegramReceiptBatch>(`/telegram/receipts/batches/${id}/cancel/`)
    return data
  },
  /** Removes the messages from the clients' chats; orders and payments themselves are not touched. */
  remove: async (items: TelegramReceiptRef[]) => {
    const { data } = await apiClient.post<TelegramReceiptDeleteResponse>('/telegram/receipts/delete/', { items })
    return data
  },
}
