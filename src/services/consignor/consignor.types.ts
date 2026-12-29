import type { ListParams } from '@/services/api/types'
import type { CountryDetail } from '@/services/country/country.types'

export type ConsignorType = 'outside_uzbekistan' | 'inside_uzbekistan'

export const CONSIGNOR_TYPE_OPTIONS: { value: ConsignorType; label: string }[] = [
  { value: 'outside_uzbekistan', label: "O'zbekistondan tashqarida" },
  { value: 'inside_uzbekistan', label: "O'zbekiston ichida" },
]

export interface Consignor {
  id: number
  created_time: string
  updated_time: string
  name: string
  phone: string
  address: string
  type: ConsignorType
  /** `null` on consignors saved before the country was required. */
  country: number | null
  /** Only in the list and the detail, not in the answer to a save. */
  country_detail?: CountryDetail | null
}

export interface ConsignorPayload {
  name: string
  phone: string
  address: string
  type: ConsignorType
  /** Required for a new consignor; once saved it can be changed but not cleared. */
  country?: number
}

export interface ConsignorListParams extends ListParams {
  type?: ConsignorType
  /** Consignors without a country are left out by this filter. */
  country?: number
}
