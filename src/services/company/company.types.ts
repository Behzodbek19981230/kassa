import type { ListParams } from '@/services/api/types'

/**
 * How order, debt-payment and vozvrat receipts reach the client's Telegram: only by "Yuborish", as soon as the receipt
 * is ready, or every day from `receipt_send_time` until midnight.
 */
export type ReceiptSendMode = 'manual' | 'auto' | 'scheduled'

export const RECEIPT_SEND_MODE_OPTIONS: { value: ReceiptSendMode; label: string }[] = [
  { value: 'manual', label: "Qo'lda" },
  { value: 'auto', label: 'Avtomatik' },
  { value: 'scheduled', label: 'Belgilangan soatda' },
]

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
  receipt_send_mode?: ReceiptSendMode
  /** Tashkent time, "21:00:00"; used only in the `scheduled` mode. */
  receipt_send_time?: string | null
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
  receipt_send_mode: ReceiptSendMode
  /** "21:00"; required in the `scheduled` mode, left out otherwise. */
  receipt_send_time?: string
  /** Omit to leave it untouched (a new company starts with the backend's default text). */
  employee_responsibilities?: string
}

export type CompanyListParams = ListParams
