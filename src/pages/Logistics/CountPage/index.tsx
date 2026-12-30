import { useParams } from 'react-router-dom';
import { PageStatus } from '@/pages/Logistics/components/shared';
import CountForm, { type CountDocument } from '@/pages/Logistics/CountPage/CountForm';
import { initialExpenseRows, type Sum } from '@/pages/Logistics/CountPage/expenseRows';
import { useExpenseCompanyIds } from '@/pages/Logistics/useExpenseCompanyIds';
import { CARGO_LIST_PATH, TRIP_LIST_PATH } from '@/pages/Logistics/useGoBack';
import { useCargoQuery, useTripQuery } from '@/services/logistics/logistics.queries';

/** Goods at a price per box × what was counted. */
function sumGoods<Item extends { id: number }>(
	items: Item[],
	quantityOf: (id: number) => number,
	priceOf: (item: Item) => { yuan?: string; dollar?: string } | null | undefined,
): Sum {
	const total = (currency: 'yuan' | 'dollar') =>
		items.reduce((sum, item) => sum + Number(priceOf(item)?.[currency] ?? 0) * quantityOf(item.id), 0);
	return { yuan: total('yuan'), dollar: total('dollar') };
}

/** Receiving a cargo into the logistics warehouse by counting it. */
export function CargoCountPage() {
	const id = Number(useParams().id);
	const query = useCargoQuery(id);
	const cargo = query.data;
	// Not looked up any more once it is accepted: the form is about to leave.
	const companies = useExpenseCompanyIds(cargo?.counted_at ? undefined : cargo?.expenses);
	if (!cargo || !query.isFetchedAfterMount || companies.isLoading) return <PageStatus query={query} backTo={CARGO_LIST_PATH} />;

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
		expenses: initialExpenseRows(cargo, companies.ids),
		extraPercent: null,
		goodsLabel: 'Kelgan tovar',
		goodsOf: (quantityOf) =>
			sumGoods(cargo.items, quantityOf, (item) => ({ yuan: item.price_yuan, dollar: item.price_dollar })),
	};
	return <CountForm key={`cargo-${id}`} document={document} />;
}

/** What the design fills in for a trip that has no percent yet. */
const DEFAULT_EXTRA_PERCENT = 5;

/** Receiving a trip into our own sklad: what is counted enters the stock at once. */
export function TripCountPage() {
	const id = Number(useParams().id);
	const query = useTripQuery(id);
	const trip = query.data;
	const companies = useExpenseCompanyIds(trip?.state === 'road' ? trip.expenses : undefined);
	if (!trip || !query.isFetchedAfterMount || companies.isLoading) return <PageStatus query={query} backTo={TRIP_LIST_PATH} />;

	const savedPercent = Number(trip.expenses?.find((expense) => expense.kind === 'extra')?.percent ?? 0);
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
		expenses: initialExpenseRows(trip, companies.ids),
		extraPercent: String(savedPercent || DEFAULT_EXTRA_PERCENT),
		goodsLabel: trip.cargo === null ? "Tovar (1-yo'l xarajati bilan)" : 'Kelgan tovar',
		goodsOf: (quantityOf) =>
			trip.cargo === null
				? { yuan: Number(trip.goods_yuan ?? 0), dollar: Number(trip.goods_dollar ?? 0) }
				: sumGoods(trip.items, quantityOf, (item) => item.unit_costs?.goods),
	};
	return <CountForm key={`trip-${id}`} document={document} />;
}
