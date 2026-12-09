import type { ListParams } from '@/services/api/types'

export interface ExpenseType {
  id: number
  name: string
  /** Who added the type: only they (Super Admin) may edit / delete it, and only on the day it was added. */
  created_by?: number | null
  created_time?: string | null
}

export interface ExpenseTypePayload {
  name: string
}

export type ExpenseTypeListParams = ListParams
