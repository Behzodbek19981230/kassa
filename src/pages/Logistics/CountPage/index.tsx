import { useParams } from 'react-router-dom';
import { PageStatus } from '@/pages/Logistics/components/shared';
import CountForm, { type CountDocument } from '@/pages/Logistics/CountPage/CountForm';
import { CARGO_LIST_PATH, TRIP_LIST_PATH } from '@/pages/Logistics/useGoBack';
import { useCargoQuery, useTripQuery } from '@/services/logistics/logistics.queries';

/** Receiving a cargo into the logistics warehouse by counting it. */
export function CargoCountPage() {
	const id = Number(useParams().id);
	const query = useCargoQuery(id);
	const cargo = query.data;
	if (!cargo || !query.isFetchedAfterMount) return <PageStatus query={query} backTo={CARGO_LIST_PATH} />;

	const document: CountDocument = {
		kind: 'cargo',
		id,
		title: `Logistika skladiga qabul: ${cargo.number}`,
		listPath: CARGO_LIST_PATH,
		detailPath: `/logistics/history/cargos/${id}`,
		isCounted: cargo.counted_at !== null,
		// Goods going straight to Uzbekistan are counted on their trip.
		redirectTo: !cargo.logistics_warehouse && cargo.trip ? `/logistics/history/trips/${cargo.trip}/count` : undefined,
		recountRequired: cargo.recount_required,
		hasPayer: true,
		date: cargo.date,
		info: [
			["Jo'natuvchi", cargo.consignor_name],
			['Qaysi logistika', cargo.logistics_company_name],
			['Qaysi skladiga', cargo.logistics_warehouse_name],
			['Fura', cargo.truck_number],
		],
		items: cargo.items.map((item) => ({ ...item, max: null })),
	};
	return <CountForm key={`cargo-${id}`} document={document} />;
}

/** Receiving a trip into our own sklad: what is counted enters the stock at once. */
export function TripCountPage() {
	const id = Number(useParams().id);
	const query = useTripQuery(id);
	const trip = query.data;
	if (!trip || !query.isFetchedAfterMount) return <PageStatus query={query} backTo={TRIP_LIST_PATH} />;

	const document: CountDocument = {
		kind: 'trip',
		id,
		title: `Sanab qabul qilish: ${trip.number}`,
		listPath: TRIP_LIST_PATH,
		detailPath: `/logistics/history/trips/${id}`,
		isCounted: trip.state !== 'road',
		recountRequired: trip.recount_required,
		// Only for goods straight from the factory; otherwise the reason is given later under "Skladga kirim".
		hasPayer: trip.cargo !== null,
		date: trip.date,
		info: [
			['Qaysi logistikadan', trip.logistics_company_name || 'Zavoddan'],
			['Qaysi skladidan', trip.logistics_warehouse_name],
			['Bizning sklad', trip.type_sklad_name],
			['Transport logistika', trip.transport_company_name],
			['Fura', trip.truck_number],
		],
		items: trip.items.map((item) => ({ ...item, max: item.max_counted })),
	};
	return <CountForm key={`trip-${id}`} document={document} />;
}
