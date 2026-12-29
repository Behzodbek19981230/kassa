import { useParams } from 'react-router-dom';
import CargoForm from '@/pages/Logistics/CargoFormPage/CargoForm';
import { PageStatus } from '@/pages/Logistics/components/shared';
import { useCustomsCompanyId } from '@/pages/Logistics/useCompanyIdByName';
import { CARGO_LIST_PATH } from '@/pages/Logistics/useGoBack';
import { useCargoQuery } from '@/services/logistics/logistics.queries';

/** "Xitoydan yuk chiqarish", and editing a cargo that hasn't been counted yet. */
export default function CargoFormPage() {
	const { id } = useParams();
	const cargoId = id ? Number(id) : undefined;
	const query = useCargoQuery(cargoId);
	const customs = useCustomsCompanyId(query.data?.expenses);

	if (cargoId === undefined) return <CargoForm key='create' />;
	// Wait for fresh data: a cached copy may be older than another user's edit.
	if (!query.data || !query.isFetchedAfterMount || customs.isLoading) return <PageStatus query={query} backTo={CARGO_LIST_PATH} />;
	return <CargoForm key={cargoId} cargo={query.data} customsCompanyId={customs.id} />;
}
