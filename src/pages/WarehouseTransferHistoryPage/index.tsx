import { useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/ui';
import { usePermissions } from '@/lib/permissions';
import TransferHistoryTab from '@/pages/WarehouseTransferHistoryPage/components/TransferHistoryTab';
import TransferBotTab from '@/pages/WarehouseTransferHistoryPage/components/TransferBotTab';
import WarehouseStaffTab from '@/pages/WarehouseTransferHistoryPage/components/WarehouseStaffTab';

export default function WarehouseTransferHistoryPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const { canViewTransferBot } = usePermissions();
	const items = [
		{ value: 'history', label: 'Transfer tarixi', content: <TransferHistoryTab /> },
		{ value: 'warehouse-staff', label: 'Xodim', content: <WarehouseStaffTab /> },
		...(canViewTransferBot ? [{ value: 'bot', label: 'Transfer bot xabarnoma', content: <TransferBotTab /> }] : []),
	];
	const tab = searchParams.get('tab');
	const activeTab = items.some((item) => item.value === tab) ? (tab as string) : 'history';

	return (
		<>

			<Tabs
				value={activeTab}
				onValueChange={(tab) => setSearchParams(tab === 'history' ? {} : { tab }, { replace: false })}
				items={items}
			/>
		</>
	);
}
