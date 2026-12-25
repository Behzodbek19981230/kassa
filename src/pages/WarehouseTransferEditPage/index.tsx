import { FaExclamationTriangle } from 'react-icons/fa';
import { useParams } from 'react-router-dom';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { useWarehouseTransferQuery } from '@/services/warehouse-transfer/warehouse-transfer.queries';
import TransferEditForm from '@/pages/WarehouseTransferEditPage/components/TransferEditForm';

export default function WarehouseTransferEditPage() {
	const { id } = useParams();
	const { canWrite } = useCurrentCompany();
	const { data, isError, error, isFetchedAfterMount } = useWarehouseTransferQuery(id ? Number(id) : undefined);

	// The form copies the transfer once, so it waits for fresh data instead of starting from a cached copy.
	if (!isFetchedAfterMount) {
		return <div className='p-5 text-center text-ca-text'>Yuklanmoqda...</div>;
	}

	const problem = isError
		? getApiErrorMessage(error, 'Transfer topilmadi')
		: !data
			? 'Transfer topilmadi'
			: !canWrite || !data.can_edit
				? "Bu transferni o'zgartirishga ruxsatingiz yo'q"
				: null;
	if (problem || !data) {
		return (
			<div className='flex items-center justify-center gap-2 p-5 text-ca-red'>
				<FaExclamationTriangle /> {problem}
			</div>
		);
	}

	return <TransferEditForm key={data.id} transfer={data} />;
}
