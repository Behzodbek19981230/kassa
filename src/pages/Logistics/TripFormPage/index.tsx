import { Navigate, useParams } from 'react-router-dom';
import { PageStatus } from '@/pages/Logistics/components/shared';
import TripForm from '@/pages/Logistics/TripFormPage/TripForm';
import { useCustomsCompanyId } from '@/pages/Logistics/useCompanyIdByName';
import { TRIP_LIST_PATH } from '@/pages/Logistics/useGoBack';
import { useTripQuery } from '@/services/logistics/logistics.queries';

/** "O'zbekistonga yuk chiqarish", and editing a trip that hasn't been counted yet. */
export default function TripFormPage() {
	const { id } = useParams();
	const tripId = id ? Number(id) : undefined;
	const query = useTripQuery(tripId);
	const customs = useCustomsCompanyId(query.data?.expenses);

	if (tripId === undefined) return <TripForm key='create' />;
	// Wait for fresh data: a cached copy may be older than another user's edit.
	if (!query.data || !query.isFetchedAfterMount || customs.isLoading) return <PageStatus query={query} backTo={TRIP_LIST_PATH} />;
	// Goods that came straight from the factory are edited on their cargo.
	if (query.data.cargo) return <Navigate to={`/logistics/history/cargos/${query.data.cargo}/edit`} replace />;
	return <TripForm key={tripId} trip={query.data} customsCompanyId={customs.id} />;
}
