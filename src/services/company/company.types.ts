import type { ListParams } from '@/services/api/types'

export interface Company {
  id: number
  created_time: string
  updated_time: string
  name: string
  code: string
  logo: string | null
  phone: string
  region: number | null
  region_detail?: { id: number; name: string } | null
  district: number | null
  district_detail?: { id: number; name: string } | null
  address: string
  is_active: boolean
  /** false → the company doesn't use Logistika: its menu and the yuan rate are hidden. */
  is_logistika: boolean
  telegram_bot_username: string | null
  telegram_channel_url: string | null
  instagram_url: string | null
  youtube_url: string | null
  /** Legal (firm) name, e.g. "Elegant Chinni MChJ". */
  firma_name?: string | null
  /** Responsible people ("Mas'ul shaxslar"): 1 = super_admin_*, 2 = admin_*. All optional. */
  super_admin_name?: string | null
  super_admin_phone?: string | null
  admin_name?: string | null
  admin_phone?: string | null
  /** HTML printed in the employee's PDF sheet ("Mas'uliyatlar"); the backend cleans it on save. */
  employee_responsibilities?: string | null
  /** The client gets the receipt through the Telegram bot by itself, without "Yuborish". */
  is_order_sent_avto_telegram?: boolean
  is_order_debt_sent_avto_telegram?: boolean
  is_vozvrat_sent_avto_telegram?: boolean
}

export interface CompanyPayload {
  name: string
  code: string
  phone: string
  region: number
  district: number
  address: string
  is_active: boolean
  is_logistika: boolean
  telegram_bot_username?: string
  telegram_channel_url?: string
  instagram_url?: string
  youtube_url?: string
  firma_name?: string
  super_admin_name?: string
  super_admin_phone?: string
  admin_name?: string
  admin_phone?: string
  is_order_sent_avto_telegram: boolean
  is_order_debt_sent_avto_telegram: boolean
  is_vozvrat_sent_avto_telegram: boolean
  /** Omit to leave it untouched (a new company starts with the backend's default text). */
  employee_responsibilities?: string
}

export type CompanyListParams = ListParams
