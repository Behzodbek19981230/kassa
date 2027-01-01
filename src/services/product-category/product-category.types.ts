import type { ListParams } from '@/services/api/types'
import type { ArchiveFields, ArchivedFilter } from '@/services/archive/archive.types'

export interface ProductCategory extends ArchiveFields {
  id: number
  created_time: string
  updated_time: string
  name: string
  sorting: number
  status: number
  sup_status: number
  created_by: number
  updated_by: number | null
  brand: number
  brand_detail?: { id: number; name: string } | null
}

export interface ProductCategoryPayload {
  name: string
  sorting: number
  status: number
  sup_status: number
  brand: number
}

export interface ProductCategoryListParams extends ListParams {
  archived?: ArchivedFilter
  brand?: number
  type_sklad?: number
}

export interface ProductCategoryNextSorting {
  model: string
  app: string
  filters: Record<string, unknown>
  first_empty_sorting: number
  message: string
}
