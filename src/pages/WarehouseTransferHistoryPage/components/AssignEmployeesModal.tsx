import EmployeePickerModal from '@/components/EmployeePickerModal';
import { useNotification } from '@/components/ui';
import {
	useAssignTransferEmployeesMutation,
	useTransferEmployeesQuery,
} from '@/services/warehouse-transfer/warehouse-transfer.queries';

interface AssignEmployeesModalProps {
	transferId: number;
	fromName: string;
	toName: string;
	itemsCount?: number;
	/** Employees are already assigned and are being changed. */
	isReassign: boolean;
	onClose: () => void;
}

export default function AssignEmployeesModal({
	transferId,
	fromName,
	toName,
	itemsCount,
	isReassign,
	onClose,
}: AssignEmployeesModalProps) {
	const { notify } = useNotification();
	const { data, isLoading, error } = useTransferEmployeesQuery(transferId);
	const assignMutation = useAssignTransferEmployeesMutation();

	return (
		<EmployeePickerModal
			title={
				isReassign
					? `№${transferId} transfer hodimlarini almashtirish`
					: `№${transferId} transferni hodimga biriktirish`
			}
			subject={
				<>
					<div className='text-sm font-semibold text-ca-heading'>
						{fromName} → {toName}
					</div>
					{itemsCount !== undefined && `${itemsCount} xil tovar`}
				</>
			}
			employees={data}
			isLoading={isLoading}
			loadError={error}
			isReassign={isReassign}
			submitLabel={(count) => (isReassign ? 'Saqlash' : count > 0 ? `Yuborish (${count})` : 'Yuborish')}
			onSave={async (selected) => {
				await assignMutation.mutateAsync({ id: transferId, employees: selected.map((e) => e.id) });
				notify({ title: `№${transferId}: hodimlar saqlandi`, text: isReassign ? undefined : 'Transfer Jarayonda' });
			}}
			onClose={onClose}
		/>
	);
}
