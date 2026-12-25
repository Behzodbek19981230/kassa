import { Navigate, Outlet } from 'react-router-dom'
import { usePermissions } from '@/lib/permissions'
import { useUserInfoQuery } from '@/services/user/user.queries'

/** Creating a transfer: Super Admin, Admin, Manager and Sklad Manager; everyone else goes home. */
export default function WarehouseTransferRoute() {
  const { isLoading } = useUserInfoQuery()
  const { canCreateWarehouseTransfer, homePath } = usePermissions()

  if (isLoading) return null
  if (!canCreateWarehouseTransfer) return <Navigate to={homePath} replace />

  return <Outlet />
}
