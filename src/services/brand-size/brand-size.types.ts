import type { ListParams } from '@/services/api/types'
import type { ArchiveFields, ArchivedFilter } from '@/services/archive/archive.types'

export interface BrandSize extends ArchiveFields {
  id: number
  created_time: string
  updated_time: string
  size: string
  type: number
  created_by: number
  updated_by: number | null
  brand: number
  product_category: number
  brand_detail?: { id: number; name: string } | null
  product_category_detail?: { id: number; name: string } | null
  type_detail?: { id: number; name: string } | null
}

export interface BrandSizePayload {
  /** Free text since the backend accepts it: "9.99", "60x120", ... */
  size: string
  type: number
  brand: number
  product_category: number
}

export interface BrandSizeListParams extends ListParams {
  archived?: ArchivedFilter
  brand?: number
  product_category?: number
  type?: number
  type_sklad?: number
}
