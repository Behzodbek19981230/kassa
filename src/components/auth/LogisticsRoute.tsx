import { Navigate, Outlet } from 'react-router-dom'
import { useCurrentCompany } from '@/lib/company'
import { usePermissions } from '@/lib/permissions'
import { useUserInfoQuery } from '@/services/user/user.queries'

/**
 * The "Logistika" section (/logistics/*): every role except Sotuvchi, only for a company with is_logistika.
 * Pages with prices or documents to edit are nested in SuperAdminRoute as well.
 */
export default function LogisticsRoute() {
  const { isLoading } = useUserInfoQuery()
  const { isLogistika, isLogistikaLoading } = useCurrentCompany()
  const { canViewLogistics, homePath } = usePermissions()

  if (isLoading || isLogistikaLoading) return null
  if (!canViewLogistics || !isLogistika) return <Navigate to={homePath} replace />

  return <Outlet />
}
