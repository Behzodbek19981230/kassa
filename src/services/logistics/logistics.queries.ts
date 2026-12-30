import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logisticsService } from '@/services/logistics/logistics.service';
import type {
	AdjustmentListParams,
	CargoCalculatePayload,
	CargoListParams,
	CargoPayload,
	CountPayload,
	CountPreviewPayload,
	EntryListParams,
	ExpensePayload,
	LogisticsDebtListParams,
	LogisticsPaymentListParams,
	LogisticsPaymentPayload,
	LogisticsProductListParams,
	LogisticsProductPayload,
	LogisticsStockListParams,
	ResolveShortagePayload,
	ShortageListParams,
	ShortagePayer,
	TripCalculatePayload,
	TripListParams,
	TripPayload,
} from '@/services/logistics/logistics.types';

/** Which document a count or an expense belongs to: a cargo or a trip. */
export type LogisticsDocumentKind = 'cargo' | 'trip';

const KEY = 'logistics';

/** Stock, costs and debts are computed from every document, so any change refreshes the whole section. */
function invalidateLogistics(queryClient: QueryClient) {
	return queryClient.invalidateQueries({ queryKey: [KEY] });
}

function useLogisticsMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn,
		onSuccess: () => {
			void invalidateLogistics(queryClient);
		},
	});
}

// ---------- Products ----------

export function useLogisticsProductListQuery(params?: LogisticsProductListParams) {
	return useQuery({
		queryKey: [KEY, 'products', params],
		queryFn: () => logisticsService.products(params),
		placeholderData: (prev) => prev,
	});
}

/** Every product of one consignor, for the cargo form. */
export function useConsignorProductsQuery(consignor?: number) {
	return useQuery({
		queryKey: [KEY, 'products', 'all', consignor],
		queryFn: () => logisticsService.allProducts({ consignor }),
		enabled: consignor !== undefined,
	});
}

export function useSaveLogisticsProductMutation() {
	return useLogisticsMutation(({ id, payload }: { id?: number; payload: LogisticsProductPayload }) =>
		id === undefined ? logisticsService.createProduct(payload) : logisticsService.updateProduct(id, payload),
	);
}

export function useLinkLogisticsProductMutation() {
	return useLogisticsMutation(({ id, warehouse }: { id: number; warehouse: number }) =>
		logisticsService.updateProduct(id, { warehouse }),
	);
}

export function useDeleteLogisticsProductMutation() {
	return useLogisticsMutation(logisticsService.deleteProduct);
}

// ---------- Cargos ----------

export function useCargoListQuery(params: CargoListParams, enabled = true) {
	return useQuery({
		queryKey: [KEY, 'cargo', 'list', params],
		queryFn: () => logisticsService.cargos(params),
		placeholderData: (prev) => prev,
		enabled,
	});
}

export function useCargoQuery(id?: number) {
	return useQuery({
		queryKey: [KEY, 'cargo', 'detail', id],
		queryFn: () => logisticsService.cargo(id as number),
		enabled: id !== undefined,
	});
}

export function useSaveCargoMutation() {
	return useLogisticsMutation(({ id, payload }: { id?: number; payload: CargoPayload }) =>
		id === undefined ? logisticsService.createCargo(payload) : logisticsService.updateCargo(id, payload),
	);
}

export function useDeleteCargoMutation() {
	return useLogisticsMutation(logisticsService.deleteCargo);
}

/** Totals of an unsaved cargo ("Hisob"); pass null while the form isn't ready for it. */
export function useCargoCalculateQuery(payload: CargoCalculatePayload | null) {
	return useQuery({
		queryKey: [KEY, 'cargo', 'calculate', payload],
		queryFn: () => logisticsService.calculateCargo(payload as CargoCalculatePayload),
		enabled: payload !== null,
		placeholderData: (prev) => (payload ? prev : undefined),
		retry: false,
	});
}

export function useSetShortagePayerMutation() {
	return useLogisticsMutation(({ id, payer }: { id: number; payer: ShortagePayer }) =>
		logisticsService.setShortagePayer(id, payer),
	);
}

// ---------- Trips ----------

export function useTripListQuery(params: TripListParams, enabled = true) {
	return useQuery({
		queryKey: [KEY, 'trip', 'list', params],
		queryFn: () => logisticsService.trips(params),
		placeholderData: (prev) => prev,
		enabled,
	});
}

export function useTripQuery(id?: number) {
	return useQuery({
		queryKey: [KEY, 'trip', 'detail', id],
		queryFn: () => logisticsService.trip(id as number),
		enabled: id !== undefined,
	});
}

export function useSaveTripMutation() {
	return useLogisticsMutation(({ id, payload }: { id?: number; payload: TripPayload }) =>
		id === undefined ? logisticsService.createTrip(payload) : logisticsService.updateTrip(id, payload),
	);
}

export function useDeleteTripMutation() {
	return useLogisticsMutation(logisticsService.deleteTrip);
}

export function useTripCalculateQuery(payload: TripCalculatePayload | null) {
	return useQuery({
		queryKey: [KEY, 'trip', 'calculate', payload],
		queryFn: () => logisticsService.calculateTrip(payload as TripCalculatePayload),
		enabled: payload !== null,
		placeholderData: (prev) => (payload ? prev : undefined),
		retry: false,
	});
}

/** Costs the products would get if this count were confirmed; pass null until every row is counted. */
export function useTripCountPreviewQuery(id: number, payload: CountPreviewPayload | null) {
	return useQuery({
		queryKey: [KEY, 'trip', 'preview', id, payload],
		queryFn: () => logisticsService.previewTripCount(id, payload as CountPreviewPayload),
		enabled: payload !== null,
		placeholderData: (prev) => (payload ? prev : undefined),
		retry: false,
	});
}

/**
 * Confirming, cancelling and deleting. The page is reloaded after a refusal too: it usually means someone else has
 * changed the document meanwhile.
 */
export function useLogisticsActionMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (run: () => Promise<unknown>) => run(),
		onSettled: () => {
			void invalidateLogistics(queryClient);
		},
	});
}

/** How many trips wait for Super Admin's confirmation (the menu badge). */
export function useTripReviewCountQuery(enabled: boolean) {
	return useQuery({
		queryKey: [KEY, 'trip', 'review-count'],
		queryFn: () => logisticsService.trips({ state: 'review', limit: 1 }),
		select: (data) => data.pagination.total,
		enabled,
		refetchInterval: 60_000,
	});
}

export function useAdjustmentListQuery(params?: AdjustmentListParams) {
	return useQuery({
		queryKey: [KEY, 'adjustment', params],
		queryFn: () => logisticsService.adjustments(params),
		placeholderData: (prev) => prev,
	});
}

// ---------- Counting and expenses, the same for both documents ----------

export function useCountMutation(kind: LogisticsDocumentKind) {
	return useLogisticsMutation(async ({ id, payload }: { id: number; payload: CountPayload }) => {
		if (kind === 'cargo') return logisticsService.countCargo(id, payload);
		return logisticsService.countTrip(id, payload);
	});
}

export function useAddExpenseMutation(kind: LogisticsDocumentKind) {
	return useLogisticsMutation(({ id, payload }: { id: number; payload: ExpensePayload }) =>
		kind === 'cargo' ? logisticsService.addCargoExpense(id, payload) : logisticsService.addTripExpense(id, payload),
	);
}

// ---------- Stock, shortages, entries ----------

export function useLogisticsStockQuery(params?: LogisticsStockListParams) {
	return useQuery({
		queryKey: [KEY, 'stock', params],
		queryFn: () => logisticsService.stock(params),
		placeholderData: (prev) => prev,
	});
}

/** The whole stock of one logistics warehouse, for the trip form. */
export function useWarehouseStockQuery(logisticsWarehouse?: number) {
	return useQuery({
		queryKey: [KEY, 'stock', 'all', logisticsWarehouse],
		queryFn: () => logisticsService.allStock({ logistics_warehouse: logisticsWarehouse }),
		enabled: logisticsWarehouse !== undefined,
	});
}

export function useShortageListQuery(params?: ShortageListParams) {
	return useQuery({
		queryKey: [KEY, 'shortage', params],
		queryFn: () => logisticsService.shortages(params),
		placeholderData: (prev) => prev,
	});
}

export function useResolveShortageMutation() {
	return useLogisticsMutation(({ id, payload }: { id: number; payload: ResolveShortagePayload }) =>
		logisticsService.resolveShortage(id, payload),
	);
}

export function useEntryListQuery(params?: EntryListParams) {
	return useQuery({
		queryKey: [KEY, 'entry', params],
		queryFn: () => logisticsService.entries(params),
		placeholderData: (prev) => prev,
	});
}

export function useLogisticsCostQuery(warehouseId?: number) {
	return useQuery({
		queryKey: [KEY, 'cost', warehouseId],
		queryFn: () => logisticsService.cost(warehouseId as number),
		enabled: warehouseId !== undefined,
	});
}

// ---------- Debts ----------

export function useLogisticsAccountListQuery(params?: LogisticsDebtListParams) {
	return useQuery({
		queryKey: [KEY, 'debt', params],
		queryFn: () => logisticsService.debts(params),
		placeholderData: (prev) => prev,
	});
}

/** Every account of one kind, for a firm picker. */
export function useAllLogisticsAccountsQuery(params: LogisticsDebtListParams) {
	return useQuery({
		queryKey: [KEY, 'debt', 'all', params],
		queryFn: () => logisticsService.debts({ ...params, limit: 1000 }),
	});
}

export function useLogisticsPaymentListQuery(params?: LogisticsPaymentListParams) {
	return useQuery({
		queryKey: [KEY, 'payment', params],
		queryFn: () => logisticsService.payments(params),
		placeholderData: (prev) => prev,
	});
}

export function useCreateLogisticsPaymentMutation() {
	return useLogisticsMutation((payload: LogisticsPaymentPayload) => logisticsService.createPayment(payload));
}

export function useDeleteLogisticsPaymentMutation() {
	return useLogisticsMutation(logisticsService.deletePayment);
}
