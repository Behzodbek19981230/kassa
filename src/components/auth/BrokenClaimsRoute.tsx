import { Navigate, Outlet } from 'react-router-dom'
import { usePermissions } from '@/lib/permissions'
import { useUserInfoQuery } from '@/services/user/user.queries'

/** "Singan tovarlar" claim page: Super Admin, Admin and Manager; everyone else goes home. */
export default function BrokenClaimsRoute() {
  const { isLoading } = useUserInfoQuery()
  const { canViewBrokenClaims, homePath } = usePermissions()

  if (isLoading) return null
  if (!canViewBrokenClaims) return <Navigate to={homePath} replace />

  return <Outlet />
}
