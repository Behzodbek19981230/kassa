import { useSearchParams } from 'react-router-dom';
import EntriesPanel from '@/pages/Logistics/EntryPage/EntriesPanel';
import ShortagesPanel from '@/pages/Logistics/EntryPage/ShortagesPanel';
import { toId } from '@/pages/Logistics/useListParams';

/** "Skladga kirim": shortages waiting for a reason, and the history of what entered our skladlar. */
export default function LogisticsEntryPage() {
	const [searchParams] = useSearchParams();
	const trip = toId(searchParams.get('trip') ?? '');

	return (
		<>
			<ShortagesPanel key={trip} trip={trip} />
			<EntriesPanel />
		</>
	);
}
