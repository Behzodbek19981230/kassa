import type { TelegramReceiptState } from '@/services/telegram-receipt/telegram-receipt.types'
import type { ListParams, PaginationMeta } from '@/services/api/types'
import type { PaymentCard } from '@/services/payment-card/payment-card.types'

export interface DebtRepaymentCompanyDetail {
  id: number
  name: string
  logo: string | null
}

export interface DebtRepaymentClientDetail {
  id: number
  created_time: string
  updated_time: string
  fio: string
  phone: string
  address: string
  total_debt: string | null
  keshbek: string | null
  is_worker: number
  is_partner: number
  is_profit_loss: number
  type: string
  created_by: number
  updated_by: number | null
  company: number
  region: number
  district: number
  worker_user: number | null
}

export interface DebtRepaymentUserDetail {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface DebtRepayment {
  id: number
  company: number
  company_detail?: DebtRepaymentCompanyDetail | null
  client: number
  client_detail?: DebtRepaymentClientDetail | null
  created_by?: number | null
  created_by_detail?: DebtRepaymentUserDetail | null
  updated_by?: number | null
  updated_by_detail?: DebtRepaymentUserDetail | null
  created_time?: string
  updated_time?: string
  /** Decimal fields are serialized as strings by the API. */
  summa: string
  text: string
  date: string
  sum_som: string
  summ_dollar: string
  summ_cart: string
  sum_transfers: string
  /** The store card the card part went to. */
  payment_card?: number | null
  payment_card_detail?: Pick<PaymentCard, 'id' | 'name' | 'last4'> & Partial<Pick<PaymentCard, 'owner_name'>> | null
  total_debt: string
  exchange_rate: string
  discount_amount: string
  discount_som?: string
  all_summ_dollar: string
  total_debt_old: string
  is_delete: number
  cr_date_time: string | null
  is_worker: number | null
  zdacha_sum: string
  zdacha_dollar: string
}

export interface DebtRepaymentPayload {
  summa: number
  text: string
  date: string
  sum_som: number
  summ_dollar: number
  summ_cart: number
  sum_transfers: number
  /** Required when `summ_cart` is above 1, otherwise null. */
  payment_card: number | null
  total_debt: number
  exchange_rate: number
  discount_amount: number
  discount_som?: number
  all_summ_dollar: number
  total_debt_old: number
  is_delete: 0 | 1
  is_worker: number | null
  zdacha_sum: number
  zdacha_dollar: number
  company: number
  client: number
}

export interface DebtRepaymentListParams extends ListParams {
  client?: number
  is_worker?: number
}

/** A single row returned by the lightweight `/debt-repayment/grouped/` listing endpoint. */
export interface DebtRepaymentGroupedItem {
  id: number
  row_type: string
  created_time?: string
  /** When the payment was accepted. */
  datetime: string
  datetime_label: string
  date: string
  date_label: string
  company: number
  company_name: string
  client: number
  client_name: string
  client_phone: string
  created_by: number
  created_by_name: string
  paid_amount: string
  all_summ_dollar: string
  summ_dollar: string
  sum_som: string
  summ_cart: string
  sum_transfers: string
  discount_amount: string
  discount_som?: string
  total_debt_old: string
  total_debt: string
  exchange_rate: string
  zdacha_sum: string
  zdacha_dollar: string
  text: string
  print_url: string
  /** false: not confirmed by an Admin / Super Admin yet, so its receipt waits. Debt and kassa don't depend on it. */
  is_read: boolean
}

export interface DebtRepaymentGroup {
  date: string
  date_label: string
  items: DebtRepaymentGroupedItem[]
}

export interface DebtRepaymentGroupedResults {
  groups: DebtRepaymentGroup[]
}

export interface DebtRepaymentGroupedFilters {
  company: string | null
  client: string | null
  start_date: string | null
  end_date: string | null
  search: string | null
}

export interface DebtRepaymentGroupedResponse {
  pagination: PaginationMeta
  filters: DebtRepaymentGroupedFilters
  results: DebtRepaymentGroupedResults
  /** Repayments not yet marked as read (`is_read`), across all pages. */
  unreadTotal?: number
}

export interface DebtRepaymentGroupedListParams extends ListParams {
  company?: number
  client?: number
  start_date?: string
  end_date?: string
  /** Filters by the payment receipt's Telegram state. */
  telegram_status?: TelegramReceiptState
}

export interface DebtRepaymentDraftListParams extends ListParams {
  company?: number
  client?: number
  created_by?: number
  date?: string
  start_date?: string
  end_date?: string
}

export interface DebtRepaymentDraftFilters {
  is_delete: number
}

export interface DebtRepaymentDraftListResponse {
  pagination: PaginationMeta
  results: DebtRepaymentGroupedResults
  filters: DebtRepaymentDraftFilters
}

export interface DebtRepaymentDraftActionResult {
  id: number
  is_delete: number
}

export interface DebtRepaymentDraftActionSummary {
  client_total_debt?: string
}

export interface DebtRepaymentDraftDeleteResponse {
  success: boolean
  message: string
  debt_repayment?: DebtRepaymentDraftActionResult
  summary?: DebtRepaymentDraftActionSummary
}

export interface DebtRepaymentReturnResponse {
  success: boolean
  message: string
  debt_repayment?: DebtRepaymentDraftActionResult
  summary?: DebtRepaymentDraftActionSummary
}

export interface DebtRepaymentHardDeleteResponse {
  success: boolean
  message: string
  deleted_id?: number
}
