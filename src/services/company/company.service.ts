import { apiClient } from '@/services/api/client'
import type { PaginatedResponse } from '@/services/api/types'
import type { Company, CompanyListParams, CompanyPayload } from '@/services/company/company.types'

function buildCompanyFormData(payload: CompanyPayload, logo?: File | null) {
  const formData = new FormData()
  formData.append('name', payload.name)
  formData.append('code', payload.code)
  formData.append('phone', payload.phone)
  formData.append('region', String(payload.region))
  formData.append('district', String(payload.district))
  formData.append('address', payload.address)
  formData.append('is_active', String(payload.is_active))
  formData.append('is_logistika', String(payload.is_logistika))
  formData.append('telegram_bot_username', payload.telegram_bot_username ?? '')
  formData.append('telegram_channel_url', payload.telegram_channel_url ?? '')
  formData.append('instagram_url', payload.instagram_url ?? '')
  formData.append('youtube_url', payload.youtube_url ?? '')
  formData.append('firma_name', payload.firma_name ?? '')
  formData.append('super_admin_name', payload.super_admin_name ?? '')
  formData.append('super_admin_phone', payload.super_admin_phone ?? '')
  formData.append('admin_name', payload.admin_name ?? '')
  formData.append('admin_phone', payload.admin_phone ?? '')
  // Always sent: the backend reads a checkbox missing from a multipart form as false.
  formData.append('is_order_sent_avto_telegram', String(payload.is_order_sent_avto_telegram))
  formData.append('is_order_debt_sent_avto_telegram', String(payload.is_order_debt_sent_avto_telegram))
  formData.append('is_vozvrat_sent_avto_telegram', String(payload.is_vozvrat_sent_avto_telegram))
  if (payload.employee_responsibilities !== undefined) {
    formData.append('employee_responsibilities', payload.employee_responsibilities)
  }
  if (logo) formData.append('logo', logo)
  return formData
}

export const companyService = {
  list: async (params?: CompanyListParams) => {
    const { data } = await apiClient.get<PaginatedResponse<Company>>('/company/', { params })
    return data
  },
  get: async (id: number) => {
    const { data } = await apiClient.get<Company>(`/company/${id}/`)
    return data
  },
  create: async (payload: CompanyPayload, logo?: File | null) => {
    const { data } = await apiClient.post<Company>('/company/', buildCompanyFormData(payload, logo), {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  update: async (id: number, payload: CompanyPayload, logo?: File | null) => {
    const { data } = await apiClient.put<Company>(`/company/${id}/`, buildCompanyFormData(payload, logo), {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  remove: async (id: number) => {
    await apiClient.delete(`/company/${id}/`)
  },
}
