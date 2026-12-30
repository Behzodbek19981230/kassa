import type { PaginationMeta } from '@/services/api/types'

/** Which record a receipt is made from: an order ("Buyurtmalar"), a debt payment ("To'langan qarzlar") or a return. */
export type TelegramReceiptType = 'order' | 'debt' | 'vozvrat'

/** `all` is accepted by the list endpoints as "every type". */
export type TelegramReceiptTypeFilter = TelegramReceiptType | 'all'

/**
 * A receipt's Telegram state. `not_connected`: the client has no confirmed bot chat (see `cannot_send_reason`).
 * `waiting`: goes out by itself once what it waits for happens (see `waiting_reason`).
 */
export type TelegramReceiptState =
  | 'not_sent'
  | 'not_connected'
  | 'waiting'
  | 'queued'
  | 'sent'
  | 'failed'
  | 'deleting'
  | 'deleted'

export const RECEIPT_TYPE_OPTIONS: { value: TelegramReceiptType; label: string }[] = [
  { value: 'order', label: 'Buyurtma cheklari' },
  { value: 'debt', label: "Qarz to'lovi cheklari" },
  { value: 'vozvrat', label: 'Vozvrat cheklari' },
]

export const RECEIPT_TYPE_SHORT_LABELS: Record<TelegramReceiptType, string> = {
  order: 'Buyurtma',
  debt: "Qarz to'lovi",
  vozvrat: 'Vozvrat',
}

export const RECEIPT_STATE_OPTIONS: { value: TelegramReceiptState; label: string }[] = [
  { value: 'not_sent', label: 'Yuborilmagan' },
  { value: 'not_connected', label: 'Botga ulanmagan' },
  { value: 'waiting', label: 'Kutilmoqda' },
  { value: 'queued', label: 'Navbatda' },
  { value: 'sent', label: 'Yuborildi' },
  { value: 'failed', label: 'Xato' },
  { value: 'deleting', label: "O'chirilmoqda" },
  { value: 'deleted', label: "O'chirilgan" },
]

/** Identifies one receipt: the order, debt payment or return it is made from. */
export interface TelegramReceiptRef {
  type: TelegramReceiptType
  id: number
}

/** One receipt with its Telegram state (`GET telegram/receipts/`, `statuses/`, and the detail endpoint). */
export interface TelegramReceiptRow extends TelegramReceiptRef {
  client: number
  client_name: string
  client_phone: string
  datetime: string
  /** Products total for an order, the previous debt for a debt payment, the returned products for a vozvrat. */
  sum: string
  /** For a vozvrat: the money given back to the client. */
  paid: string
  remaining_debt: string
  state: TelegramReceiptState
  /** What a `waiting` receipt waits for, e.g. "Soat 21:00 da yuboriladi"; empty in other states. */
  waiting_reason?: string
  /** Why it failed; on a `sent` receipt: it is in the chat but could not be deleted. */
  error: string
  /** `failed` without a Telegram answer: the receipt may have reached the client after all. */
  needs_check: boolean
  sent_at: string | null
  sent_by: string | null
  attempts: number
  can_send: boolean
  cannot_send_reason: string
  /** Within 48 hours of sending and the message is in the chat. */
  can_delete: boolean
  delete_until: string | null
}

export interface TelegramReceiptCounts {
  total: number
  not_sent: number
  not_connected: number
  /** Missing when the backend does not count waiting receipts separately. */
  waiting?: number
  queued: number
  sent: number
  failed: number
  deleting: number
  deleted: number
}

export interface TelegramReceiptListParams {
  /** Required unless `client` is given: then every receipt of the client is listed, newest first. */
  date?: string
  client?: number
  type?: TelegramReceiptTypeFilter
  status?: TelegramReceiptState
  /** Client name, phone or receipt number. */
  search?: string
  page?: number
  limit?: number
}

export interface TelegramReceiptListResponse {
  pagination: PaginationMeta
  results: TelegramReceiptRow[]
  filters: unknown
  /** KPI cards: follow `type` and `search`, not `status`. */
  counts: TelegramReceiptCounts
  /** For "Yuborilmaganlarni yuborish (N)"; ignores every filter but `client`. */
  day_not_sent: number
}

export interface TelegramReceiptDate extends TelegramReceiptCounts {
  date: string
  orders: number
  debts: number
  vozvrats: number
  last_sent_at: string | null
}

export interface TelegramReceiptDatesParams {
  start_date?: string
  end_date?: string
  /** Only this client's receipts; without dates the whole history, and no limit on the range. */
  client?: number
  type?: TelegramReceiptTypeFilter
}

export interface TelegramReceiptDatesResponse {
  /** null for a client's whole history. */
  start_date: string | null
  end_date: string | null
  results: TelegramReceiptDate[]
}

export type TelegramReceiptHistoryEvent =
  | 'sent'
  | 'failed'
  | 'waiting'
  | 'queued'
  | 'cancelled'
  | 'deleted'
  | 'delete_failed'
  /** The client was told that the order, payment or return is cancelled. */
  | 'cancel_sent'

export interface TelegramReceiptHistoryItem {
  datetime: string
  event: TelegramReceiptHistoryEvent
  text: string
  user: string | null
}

export interface TelegramReceiptDetail extends TelegramReceiptRow {
  history: TelegramReceiptHistoryItem[]
}

export interface TelegramReceiptPreview extends TelegramReceiptRef {
  /** Telegram HTML: only `<b>`, names already escaped. */
  caption: string
  /** Data URLs, one per page of the receipt. */
  images: string[]
}

/** A receipt picked for sending. `resend` is needed for one already `sent`, or the backend skips it. */
export interface TelegramReceiptSendItem extends TelegramReceiptRef {
  resend?: boolean
}

/** Send the picked receipts. */
export interface TelegramReceiptSendItemsPayload {
  items: TelegramReceiptSendItem[]
  /** "Avvalgi xabarni o'chirib yuborish" (backend default: true). */
  replace_previous?: boolean
}

/** Send every receipt of a day in the given states, minus `exclude`. */
export interface TelegramReceiptSendAllPayload {
  all: true
  date: string
  /** Must be sent when a client is picked, or the whole day's clients get their receipts. */
  client?: number
  type?: TelegramReceiptTypeFilter
  statuses?: TelegramReceiptState[]
  exclude?: TelegramReceiptRef[]
  replace_previous?: boolean
}

export type TelegramReceiptSendPayload = TelegramReceiptSendItemsPayload | TelegramReceiptSendAllPayload

export type TelegramReceiptDeletePayload =
  | { items: TelegramReceiptRef[] }
  | { all: true; date: string; client?: number; type?: TelegramReceiptTypeFilter; exclude?: TelegramReceiptRef[] }

export type TelegramReceiptJobAction = 'send' | 'delete'
export type TelegramReceiptJobStatus = 'running' | 'done' | 'stopped'

export interface TelegramReceiptJob {
  id: number
  action: TelegramReceiptJobAction
  status: TelegramReceiptJobStatus
  created_at: string
  created_by: string | null
  finished_at: string | null
  total: number
  done: number
  queued: number
  cancelled: number
  failed: number
}

export type TelegramReceiptSkipReason =
  | 'not_connected'
  | 'in_progress'
  | 'waiting'
  /** It, or one before it in the client's queue, needs an Admin's approval first (see `blocked_by`). */
  | 'not_approved'
  | 'already_sent'
  | 'not_found'
  | 'too_old'
  | 'no_message'

export const SKIP_REASON_LABELS: Record<TelegramReceiptSkipReason, string> = {
  not_connected: 'botga ulanmagan',
  in_progress: 'navbatda turibdi',
  waiting: 'kutmoqda (faqat Admin yubora oladi)',
  not_approved: 'avval tasdiqlanishi kerak',
  already_sent: 'oldin yuborilgan',
  not_found: 'topilmadi',
  too_old: "48 soatdan o'tgan",
  no_message: "chatda xabar yo'q",
}

/**
 * An unapproved debt payment or vozvrat that holds back the client's receipts. The `url` and `review_url` it comes with
 * are the records' usual endpoints, so they are not used.
 */
export interface TelegramReceiptBlocker extends TelegramReceiptRef {
  date?: string
  datetime?: string
  client?: number
  client_name?: string
  client_phone?: string
  /** Money paid, or the returned products' total for a vozvrat. */
  amount?: string
  debt_before?: string
  debt_after?: string
  created_by?: string | null
}

export interface TelegramReceiptJobResponse {
  job: TelegramReceiptJob
  /** `blocked_by`: the unapproved debt payment or vozvrat, for `not_approved`. */
  skipped: (TelegramReceiptRef & { reason: TelegramReceiptSkipReason; blocked_by?: TelegramReceiptBlocker | null })[]
}

/** A receipt's own state inside a job. `unknown`: no answer from Telegram, needs checking. */
export type TelegramReceiptJobItemStatus =
  | 'queued'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'unknown'
  | 'cancelled'
  | 'deleting'
  | 'deleted'

export interface TelegramReceiptJobItem extends TelegramReceiptRef {
  client: number
  client_name: string
  status: TelegramReceiptJobItemStatus
  error: string
  sent_at: string | null
}

export interface TelegramReceiptJobDetailResponse {
  pagination: PaginationMeta
  results: TelegramReceiptJobItem[]
  filters: unknown
  job: TelegramReceiptJob
}

export const receiptKey = (ref: TelegramReceiptRef) => `${ref.type}:${ref.id}`

export const toReceiptRef = (ref: TelegramReceiptRef): TelegramReceiptRef => ({ type: ref.type, id: ref.id })

/** The receipt's label, e.g. "Buyurtma № 191". */
export const receiptLabel = (ref: TelegramReceiptRef) => `${RECEIPT_TYPE_SHORT_LABELS[ref.type]} № ${ref.id}`
