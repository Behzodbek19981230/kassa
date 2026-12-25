import type { ListParams } from '@/services/api/types'

export interface SkladType {
  id: number
  name: string
  /** true: a warehouse, false: a shop. Decides who prepares and confirms transfers leaving from it. */
  is_sklad?: boolean
}

export interface SkladTypePayload {
  name: string
  is_sklad: boolean
}

export interface SkladTypeListParams extends ListParams {
  /** true: only warehouses, false: only shops. */
  is_sklad?: boolean
}
