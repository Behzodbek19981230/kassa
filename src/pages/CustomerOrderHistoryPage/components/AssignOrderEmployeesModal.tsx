import EmployeePickerModal from '@/components/EmployeePickerModal';
import { useNotification } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import {
	useAssignOrderEmployeesMutation,
	useOrderEmployeesQuery,
} from '@/services/order-account-history/order-account-history.queries';
import type { OrderAccountHistoryItem } from '@/services/order-account-history/order-account-history.types';

interface AssignOrderEmployeesModalProps {
	order: Pick<OrderAccountHistoryItem, 'id' | 'client_name' | 'created_time' | 'employees'>;
	onClose: () => void;
}

/** Assigns an order's sklad part to sklad employees; the newly added ones get its picture in the Telegram bot. */
export default function AssignOrderEmployeesModal({ order, onClose }: AssignOrderEmployeesModalProps) {
	const { notify } = useNotification();
	const { data, isLoading, error } = useOrderEmployeesQuery(order.id);
	const assignMutation = useAssignOrderEmployeesMutation();
	const assigned = order.employees ?? [];
	const isReassign = assigned.length > 0;

	return (
		<EmployeePickerModal
			title={isReassign ? 'Buyurtma hodimini almashtirish' : 'Buyurtmani hodimga biriktirish'}
			subject={
				<>
					<div className='text-sm font-semibold text-ca-heading'>{order.client_name}</div>
					{formatDateTime(order.created_time)}
				</>
			}
			// The endpoint only returns sklad employees, without a role.
			employees={data?.map((e) => ({ ...e, role: 'sklad_xodim', role_name: 'Sklad xodimi' }))}
			isLoading={isLoading}
			loadError={error}
			isReassign={isReassign}
			unavailable={data ? assigned.filter((a) => !data.some((e) => e.id === a.id)).map((a) => a.name) : []}
			submitLabel={() => (isReassign ? 'Saqlash' : 'Biriktirish')}
			onSave={async (selected) => {
				await assignMutation.mutateAsync({ id: order.id, employees: selected.map((e) => e.id) });
				const sentCount = selected.filter((e) => e.is_connected && !e.is_assigned).length;
				notify({
					title: isReassign ? 'Hodimlar saqlandi' : 'Buyurtma biriktirildi',
					text: sentCount > 0 ? `${sentCount} hodimga rasm yuborilmoqda` : undefined,
				});
			}}
			onClose={onClose}
		/>
	);
}
