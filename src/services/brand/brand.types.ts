import type { ListParams } from '@/services/api/types'
import type { ArchiveFields, ArchivedFilter } from '@/services/archive/archive.types'

export interface Brand extends ArchiveFields {
  id: number
  created_time: string
  updated_time: string
  name: string
  sorting: number
  status: number
  sup_status: number
  created_by: number
  updated_by: number | null
}

export interface BrandPayload {
  name: string
  sorting: number
  status: number
  sup_status: number
}

export interface BrandListParams extends ListParams {
  archived?: ArchivedFilter
  type_sklad?: number
  sorting?: number
}

export interface BrandNextSorting {
  model: string
  app: string
  filters: Record<string, unknown>
  first_empty_sorting: number
  message: string
}
