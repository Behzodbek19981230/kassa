import EmployeePickerModal from '@/components/EmployeePickerModal';
import { useNotification } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import {
	useAssignOrderEmployeesMutation,
	useOrderEmployeesQuery,
} from '@/services/order-account-history/order-account-history.queries';
import type { OrderAccountHistoryItem } from '@/services/order-account-history/order-account-history.types';

interface AssignOrderEmployeesModalProps {
	order: Pick<OrderAccountHistoryItem, 'id' | 'client_name' | 'created_time' | 'employees' | 'shop_employees'>;
	/** Which part of the order: the sklad's or the store's. */
	isSklad: boolean;
	onClose: () => void;
}

/** Assigns one part of an order to employees; the newly added ones get its picture in the Telegram bot. */
export default function AssignOrderEmployeesModal({ order, isSklad, onClose }: AssignOrderEmployeesModalProps) {
	const { notify } = useNotification();
	const { data, isLoading, error } = useOrderEmployeesQuery(order.id, isSklad);
	const assignMutation = useAssignOrderEmployeesMutation();
	const assigned = (isSklad ? order.employees : order.shop_employees) ?? [];
	const partName = isSklad ? 'Sklad' : "Do'kon";
	const isReassign = assigned.length > 0;

	return (
		<EmployeePickerModal
			title={`${partName}: ${isReassign ? 'buyurtma hodimini almashtirish' : 'buyurtmani hodimga biriktirish'}`}
			subject={
				<>
					<div className='text-sm font-semibold text-ca-heading'>{order.client_name}</div>
					{formatDateTime(order.created_time)}
				</>
			}
			// Without a role from the server everyone goes under one heading.
			employees={data?.map((e) => ({ ...e, role: e.role ?? '', role_name: e.role_name ?? `${partName} hodimlari` }))}
			isLoading={isLoading}
			loadError={error}
			isReassign={isReassign}
			unavailable={data ? assigned.filter((a) => !data.some((e) => e.id === a.id)).map((a) => a.name) : []}
			submitLabel={() => (isReassign ? 'Saqlash' : 'Biriktirish')}
			onSave={async (selected) => {
				await assignMutation.mutateAsync({ id: order.id, isSklad, employees: selected.map((e) => e.id) });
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
