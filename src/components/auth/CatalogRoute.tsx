import { Navigate, Outlet } from 'react-router-dom'
import { usePermissions } from '@/lib/permissions'
import { useUserInfoQuery } from '@/services/user/user.queries'

/** "Katalog" (/catalog): for now only is_staff users; everyone else goes home. */
export default function CatalogRoute() {
  const { isLoading } = useUserInfoQuery()
  const { canViewCatalog, homePath } = usePermissions()

  if (isLoading) return null
  if (!canViewCatalog) return <Navigate to={homePath} replace />

  return <Outlet />
}
