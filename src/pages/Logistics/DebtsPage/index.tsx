import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui';
import DebtsPanel from '@/pages/Logistics/DebtsPage/DebtsPanel';
import PaymentsPanel from '@/pages/Logistics/DebtsPage/PaymentsPanel';

const TABS = [
	{ key: 'consignors', label: "Chet el jo'natuvchilari" },
	{ key: 'companies', label: 'Logistika firmalari' },
	{ key: 'payments', label: "To'lovlar tarixi" },
] as const;

/** "Mening qarzlarim" of the Logistika section: what we owe factories and logistics companies, and our payments. */
export default function LogisticsDebtsPage() {
	// In the URL with the tab's filters, so a refresh or "back" shows the same list.
	const [searchParams, setSearchParams] = useSearchParams();
	const tab = TABS.find(({ key }) => key === searchParams.get('tab'))?.key ?? 'consignors';

	return (
		<>
			<div className='mb-4 flex flex-wrap gap-2'>
				{TABS.map(({ key, label }) => (
					<Button
						key={key}
						type='button'
						variant={key === tab ? 'theme' : 'white'}
						className='flex-1 whitespace-nowrap'
						aria-pressed={key === tab}
						onClick={() => key !== tab && setSearchParams(key === 'consignors' ? {} : { tab: key })}
					>
						{label}
					</Button>
				))}
			</div>
			{tab === 'consignors' && <DebtsPanel key={tab} group='consignor' />}
			{tab === 'companies' && <DebtsPanel key={tab} group='logistics_company' />}
			{tab === 'payments' && <PaymentsPanel />}
		</>
	);
}
