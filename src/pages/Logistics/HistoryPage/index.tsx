import { useSearchParams } from 'react-router-dom';
import { Badge, Button, Panel } from '@/components/ui';
import { usePermissions } from '@/lib/permissions';
import CargoTab from '@/pages/Logistics/HistoryPage/CargoTab';
import TripTab from '@/pages/Logistics/HistoryPage/TripTab';
import { useTripReviewCountQuery } from '@/services/logistics/logistics.queries';

/** "Logistika tarixi": cargos (factory -> logistics warehouse) and trips (-> Uzbekistan). */
export default function LogisticsHistoryPage() {
	// In the URL with the tab's filters, so a refresh or "back" shows the same list.
	const [searchParams, setSearchParams] = useSearchParams();
	const isTrips = searchParams.get('tab') === 'trips';
	const { isSuperAdmin } = usePermissions();
	const reviewCount = useTripReviewCountQuery(isSuperAdmin).data ?? 0;

	return (
		<Panel title='Logistika tarixi'>
			<div className='mb-4 flex gap-2'>
				<Button
					type='button'
					variant={isTrips ? 'white' : 'theme'}
					className='flex-1'
					onClick={() => isTrips && setSearchParams({})}
				>
					Chet eldan → Logistika skladga
				</Button>
				<Button
					type='button'
					variant={isTrips ? 'theme' : 'white'}
					className='flex-1'
					onClick={() => !isTrips && setSearchParams({ tab: 'trips' })}
				>
					Logistika skladdan → O'zbekistonga
					{reviewCount > 0 && <Badge variant='danger' className='ml-2'>{reviewCount}</Badge>}
				</Button>
			</div>
			{isTrips ? <TripTab /> : <CargoTab />}
		</Panel>
	);
}
