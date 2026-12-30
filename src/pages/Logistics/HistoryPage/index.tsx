import { useSearchParams } from 'react-router-dom';
import { Button, Panel } from '@/components/ui';
import CargoTab from '@/pages/Logistics/HistoryPage/CargoTab';
import TripTab from '@/pages/Logistics/HistoryPage/TripTab';

/** "Logistika tarixi": cargos (factory -> logistics warehouse) and trips (-> Uzbekistan). */
export default function LogisticsHistoryPage() {
	// In the URL with the tab's filters, so a refresh or "back" shows the same list.
	const [searchParams, setSearchParams] = useSearchParams();
	const isTrips = searchParams.get('tab') === 'trips';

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
				</Button>
			</div>
			{isTrips ? <TripTab /> : <CargoTab />}
		</Panel>
	);
}
