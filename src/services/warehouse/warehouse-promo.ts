import { todayTashkent } from '@/lib/date'
import type { WarehousePromoFields, WarehousePromoState, WarehousePromoStatus } from '@/services/warehouse/warehouse.types'

export const PROMO_STATUS_OPTIONS: { value: WarehousePromoStatus; label: string; description: string }[] = [
  { value: 'regular', label: 'Oddiy', description: 'Belgi chiqmaydi, katalogda hozirgidek' },
  { value: 'new', label: 'Yangi', description: 'Yangi kelgan tovar' },
  { value: 'sale', label: 'Aksiya', description: 'Vaqtinchalik maxsus taklif' },
  { value: 'discount', label: 'Chegirma', description: 'Narx tushirilgan' },
  { value: '1+1', label: '1+1', description: "Bittasiga bitta sovg'a" },
  { value: '2+1', label: '2+1', description: "Ikkitasiga bitta sovg'a" },
]

export const PROMO_STATE_LABELS: Record<WarehousePromoState, string> = {
  regular: 'Oddiy',
  scheduled: 'Rejalashtirilgan',
  active: 'Amalda',
  expired: 'Tugagan',
}

export const PROMO_NOTE_MAX_LENGTH = 255

export function promoStatusLabel(status: WarehousePromoStatus) {
  return PROMO_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
}

/** The backend's `promo_state`, else worked out from the dates (both days included, Tashkent time). */
export function promoState(row: WarehousePromoFields): WarehousePromoState {
  if (!row.promo_status || row.promo_status === 'regular') return 'regular'
  if (row.promo_state) return row.promo_state
  const today = todayTashkent()
  if (row.promo_from && row.promo_from > today) return 'scheduled'
  if (row.promo_until && row.promo_until < today) return 'expired'
  return 'active'
}

/** Days from today (Tashkent) to the end date, for rows that come without the server's `days_left`. */
export function promoDaysLeft(until?: string | null) {
  return until ? Math.round((Date.parse(until) - Date.parse(todayTashkent())) / 86_400_000) : null
}

/** "9 kun qoldi" / "Ertaga tugaydi" / "Bugun oxirgi kun"; empty without an end date or once it has passed. */
export function promoDaysLeftText(days: number | null) {
  if (days === null || days < 0) return ''
  if (days === 0) return 'Bugun oxirgi kun'
  if (days === 1) return 'Ertaga tugaydi'
  return `${days} kun qoldi`
}
