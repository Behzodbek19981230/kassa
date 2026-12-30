import { apiClient } from '@/services/api/client'
import type {
  TelegramReceiptDatesParams,
  TelegramReceiptDatesResponse,
  TelegramReceiptDeletePayload,
  TelegramReceiptDetail,
  TelegramReceiptJob,
  TelegramReceiptJobDetailResponse,
  TelegramReceiptJobResponse,
  TelegramReceiptListParams,
  TelegramReceiptListResponse,
  TelegramReceiptPreview,
  TelegramReceiptRef,
  TelegramReceiptRow,
  TelegramReceiptSendPayload,
  TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types'

/** Sending order / debt-payment / vozvrat receipts to clients through the Telegram bot (super_admin, admin, manager). */
export const telegramReceiptService = {
  /** Per-day totals ("Mijoz telegramiga yuborishlar"). Without dates: the last 31 days; at most 93 days (no limit with `client`). */
  listDates: async (params?: TelegramReceiptDatesParams) => {
    const { data } = await apiClient.get<TelegramReceiptDatesResponse>('/telegram/receipts/dates/', { params })
    return data
  },
  /** Receipts of one day, or of one client, with their Telegram state. */
  list: async (params: TelegramReceiptListParams) => {
    const { data } = await apiClient.get<TelegramReceiptListResponse>('/telegram/receipts/', { params })
    return data
  },
  /** The Telegram state of the given orders / debt payments / vozvrats (at most 500 ids), for the list columns. */
  statuses: async (type: TelegramReceiptType, ids: number[]) => {
    const { data } = await apiClient.get<{ results: TelegramReceiptRow[] }>('/telegram/receipts/statuses/', {
      params: { type, ids: ids.join(',') },
    })
    return data.results
  },
  detail: async ({ type, id }: TelegramReceiptRef) => {
    const { data } = await apiClient.get<TelegramReceiptDetail>(`/telegram/receipts/${type}/${id}/`)
    return data
  },
  /** What the client receives, built from current data. */
  preview: async ({ type, id }: TelegramReceiptRef) => {
    const { data } = await apiClient.get<TelegramReceiptPreview>(`/telegram/receipts/${type}/${id}/preview/`)
    return data
  },
  /** Queues receipts for sending (202); the returned job is polled for progress. */
  send: async (payload: TelegramReceiptSendPayload) => {
    const { data } = await apiClient.post<TelegramReceiptJobResponse>('/telegram/receipts/send/', payload)
    return data
  },
  /** Removes messages from the clients' chats (202); orders, payments and vozvrats are not touched. */
  remove: async (payload: TelegramReceiptDeletePayload) => {
    const { data } = await apiClient.post<TelegramReceiptJobResponse>('/telegram/receipts/delete/', payload)
    return data
  },
  getJob: async (id: number, limit = 100) => {
    const { data } = await apiClient.get<TelegramReceiptJobDetailResponse>(`/telegram/receipts/jobs/${id}/`, {
      params: { limit },
    })
    return data
  },
  /** Receipts already being sent finish; the rest are cancelled. */
  stopJob: async (id: number) => {
    const { data } = await apiClient.post<{ job: TelegramReceiptJob }>(`/telegram/receipts/jobs/${id}/stop/`)
    return data.job
  },
  /** Jobs still running, to bring their progress back after a page reload. */
  activeJobs: async () => {
    const { data } = await apiClient.get<{ results: TelegramReceiptJob[] }>('/telegram/receipts/jobs/active/')
    return data.results
  },
}
