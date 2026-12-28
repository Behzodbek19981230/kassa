import type { ListParams } from '@/services/api/types'

export type ClientType = 'wholesale' | 'shop' | 'dastavka' | 'retail' | 'branch' | 'telegram'

export const CLIENT_TYPE_OPTIONS: { value: ClientType; label: string }[] = [
  { value: 'wholesale', label: 'Optom Mijoz' },
  { value: 'shop', label: 'Bozor Mijoz' },
  { value: 'dastavka', label: 'Dastavka Mijoz' },
  { value: 'retail', label: 'Dona Mijoz' },
  { value: 'branch', label: 'Filial Mijoz' },
  { value: 'telegram', label: 'Telegram Mijoz' },
]

export const CLIENT_PROFIT_LOSS_OPTIONS = [
  { value: '1', label: 'Hisoblansin' },
  { value: '0', label: 'Hisoblanmasin' },
]

export const CLIENT_BLOCKED_OPTIONS = [
  { value: 'true', label: 'Bloklangan' },
  { value: 'false', label: 'Bloklanmagan' },
]

export const CLIENT_PRODUCT_COUNT_VIEW_OPTIONS = [
  { value: 'true', label: "Ko'rinadi" },
  { value: 'false', label: "Ko'rinmaydi" },
]

export interface ClientCompanyDetail {
  id: number
  name: string
  logo: string | null
}

export interface ClientRegionDetail {
  id: number
  name: string
}

export interface ClientDistrictDetail {
  id: number
  code: string
  name: string
  region: number
  is_active: boolean
  region_detail?: ClientRegionDetail | null
}

export interface ClientUserDetail {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface Client {
  id: number
  fio: string
  phone: string
  address: string
  /** Decimal fields are serialized as strings by the API. */
  total_debt: string | null
  debt_limit?: string | null
  keshbek: string | null
  is_worker: number
  is_partner: number
  is_profit_loss: number
  is_blocked?: boolean
  is_blocked_date?: string | null
  /** Whether the client sees how many of each product are left in the Telegram catalog. */
  is_product_count_view?: boolean
  type: ClientType
  company: number
  company_detail?: ClientCompanyDetail | null
  region: number
  region_detail?: ClientRegionDetail | null
  district: number
  district_detail?: ClientDistrictDetail | null
  worker_user: number | null
  worker_user_detail?: ClientUserDetail | null
  created_by?: number | null
  created_by_detail?: ClientUserDetail | null
  updated_by?: number | null
  updated_by_detail?: ClientUserDetail | null
  created_time?: string
  updated_time?: string
}

/**
 * Body for creating/updating a client. Only the fields the current role can edit are sent;
 * anything left out keeps its existing (or the server's default) value.
 */
export interface ClientPayload {
  fio: string
  phone: string
  address: string
  type: ClientType
  region: number
  district: number
  total_debt?: number
  /** null means no limit. Super Admin only. */
  debt_limit?: number | null
  /** Super Admin only. */
  keshbek?: number
  is_profit_loss?: 0 | 1
  is_blocked?: boolean
  /** Super Admin only: the API answers 403 to anyone else who sends it. */
  is_product_count_view?: boolean
  /** Sent on create only. */
  company?: number
}

export interface ClientListParams extends ListParams {
  type?: ClientType
  region?: number
  district?: number
  worker_user?: number
  created_by?: number
  is_profit_loss?: 0 | 1
  is_telegram_started?: 0 | 1
  is_blocked?: boolean
  is_product_count_view?: boolean
  status?: string
}

/** Filters honoured by `/client/export/{pdf,xlsx}/` (Super Admin only). */
export interface ClientExportParams {
  worker_user?: number
  region?: number
  district?: number
  is_blocked?: boolean
  status?: string
}
