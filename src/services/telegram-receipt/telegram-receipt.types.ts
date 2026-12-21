import type { ListParams, PaginationMeta } from '@/services/api/types'

/** Which record a receipt is made from: an order ("Buyurtmalar") or a debt payment ("To'langan qarzlar"). */
export type TelegramReceiptType = 'order' | 'debt_repayment'

/**
 * A receipt's Telegram state for one order / debt payment.
 * not_sent: never sent; queued: waiting in a batch; sent: in the client's chat; failed: Telegram refused it;
 * deleted: removed from the client's chat; not_connected: the client has no confirmed bot chat, so it cannot be sent.
 */
export type TelegramReceiptStatus = 'not_sent' | 'queued' | 'sent' | 'failed' | 'deleted' | 'not_connected'

export const RECEIPT_TYPE_OPTIONS: { value: TelegramReceiptType; label: string }[] = [
  { value: 'order', label: 'Buyurtma cheklari' },
  { value: 'debt_repayment', label: "Qarz to'lovi cheklari" },
]

export const RECEIPT_TYPE_SHORT_LABELS: Record<TelegramReceiptType, string> = {
  order: 'Buyurtma',
  debt_repayment: "Qarz to'lovi",
}

export const RECEIPT_STATUS_OPTIONS: { value: TelegramReceiptStatus; label: string }[] = [
  { value: 'not_sent', label: 'Yuborilmagan' },
  { value: 'queued', label: 'Navbatda' },
  { value: 'sent', label: 'Yuborildi' },
  { value: 'failed', label: 'Xato' },
  { value: 'deleted', label: "O'chirilgan" },
  { value: 'not_connected', label: 'Botga ulanmagan' },
]

/** The Telegram state the order / debt-payment list endpoints attach to each row (`telegram_receipt`). */
export interface TelegramReceiptState {
  status: TelegramReceiptStatus
  sent_at: string | null
  error?: string | null
}

/** Identifies one receipt: the record it is made from. */
export interface TelegramReceiptRef {
  receipt_type: TelegramReceiptType
  object_id: number
}

/** One receipt row, as listed in the send modal and in a day's "Telegram yuborishlar" list. */
export interface TelegramReceiptRow extends TelegramReceiptRef {
  /** The receipt number shown as "№ 191". */
  number: number | string
  date: string
  client: number
  client_name: string
  /** "Mahsulot summasi" for an order, the paid amount for a debt payment. */
  total_amount: string
  paid_amount: string
  remaining_debt: string
  status: TelegramReceiptStatus
  error: string | null
  sent_at: string | null
  sent_by_name: string | null
  attempts: number
  /** Sent and still within Telegram's 48-hour delete window. */
  can_delete: boolean
}

export interface TelegramReceiptSummary {
  total: number
  sent: number
  failed: number
  deleted: number
  not_sent: number
  not_connected: number
  queued?: number
}

export interface TelegramReceiptListParams extends ListParams {
  date?: string
  receipt_type?: TelegramReceiptType
  status?: TelegramReceiptStatus
}

export interface TelegramReceiptListResponse {
  pagination: PaginationMeta
  results: TelegramReceiptRow[]
  summary: TelegramReceiptSummary
}

export interface TelegramReceiptPreview {
  /** The text sent with the receipt image. */
  caption: string
  image_url: string | null
}

export interface TelegramReceiptHistoryEvent {
  at: string
  text: string
  is_error?: boolean
}

export interface TelegramReceiptDetail extends TelegramReceiptRow {
  image_url: string | null
  history: TelegramReceiptHistoryEvent[]
}

export interface TelegramReceiptSendPayload {
  items: TelegramReceiptRef[]
  /** Resend: first delete the previous message from the client's chat (if still within 48 hours). */
  delete_previous?: boolean
}

export type TelegramReceiptBatchStatus = 'processing' | 'done' | 'cancelled'

export interface TelegramReceiptBatchItem extends TelegramReceiptRef {
  number: number | string
  client_name: string
  status: TelegramReceiptStatus
  error: string | null
}

export interface TelegramReceiptBatch {
  id: number
  status: TelegramReceiptBatchStatus
  /** The day the receipts belong to ("2026-12-12"), for "Yuborilganlarni ko'rish". */
  date: string | null
  total: number
  sent_count: number
  failed_count: number
  queued_count: number
  items: TelegramReceiptBatchItem[]
}

export interface TelegramReceiptDeleteResponse {
  deleted: number
  failed: number
  results: (TelegramReceiptRef & { status: TelegramReceiptStatus; error: string | null })[]
}

export interface TelegramReceiptDay {
  date: string
  order_count: number
  debt_repayment_count: number
  total: number
  sent: number
  failed: number
  deleted: number
  not_sent: number
  not_connected: number
  last_sent_at: string | null
}

export interface TelegramReceiptDayListParams extends ListParams {
  start_date?: string
  end_date?: string
  receipt_type?: TelegramReceiptType
}

export interface TelegramReceiptDayListResponse {
  pagination: PaginationMeta
  results: TelegramReceiptDay[]
}

export const receiptKey = (ref: TelegramReceiptRef) => `${ref.receipt_type}:${ref.object_id}`
