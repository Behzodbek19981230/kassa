import { apiClient } from '@/services/api/client';
import type { PaginatedResponse } from '@/services/api/types';
import type {
	AdjustmentListParams,
	CargoCalculatePayload,
	CargoCalculateResponse,
	CargoDetail,
	CargoListItem,
	CargoListParams,
	CargoPayload,
	ConfirmTripPayload,
	CountPayload,
	CountPreviewPayload,
	CountPreviewProduct,
	CountResponse,
	EntryListParams,
	ExpensePayload,
	ExpenseUpdatePayload,
	LogisticsAdjustmentResponse,
	LogisticsCost,
	LogisticsDebtListParams,
	LogisticsDebtResponse,
	LogisticsEntry,
	LogisticsPayment,
	LogisticsPaymentListParams,
	LogisticsPaymentPayload,
	LogisticsPaymentResponse,
	LogisticsProduct,
	LogisticsProductListParams,
	LogisticsProductPayload,
	LogisticsShortage,
	LogisticsStockItem,
	LogisticsStockListParams,
	LogisticsStockResponse,
	ResolveShortagePayload,
	ShortageListParams,
	ShortagePayer,
	TripCalculatePayload,
	TripCalculateResponse,
	TripDetail,
	TripListItem,
	TripListParams,
	TripPayload,
} from '@/services/logistics/logistics.types';

const BASE_PATH = '/logistics';
/** The backend's largest page. */
const MAX_PAGE_SIZE = 1000;

async function get<T>(path: string, params?: object) {
	const { data } = await apiClient.get<T>(`${BASE_PATH}/${path}/`, { params });
	return data;
}

export type ExportFormat = 'pdf' | 'xlsx';

/** A long list takes the backend several seconds, a slow connection more. */
const EXPORT_TIMEOUT_MS = 120_000;

async function post<T>(path: string, payload: object) {
	const { data } = await apiClient.post<T>(`${BASE_PATH}/${path}/`, payload);
	return data;
}

async function put<T>(path: string, payload: object) {
	const { data } = await apiClient.put<T>(`${BASE_PATH}/${path}/`, payload);
	return data;
}

async function patch<T>(path: string, payload: object) {
	const { data } = await apiClient.patch<T>(`${BASE_PATH}/${path}/`, payload);
	return data;
}

async function remove(path: string) {
	await apiClient.delete(`${BASE_PATH}/${path}/`);
}

/** Walks every page; for the forms, which need the whole list at once. */
async function getAll<T>(path: string, params: object): Promise<T[]> {
	const results: T[] = [];
	for (let page = 1; ; page += 1) {
		const data = await get<PaginatedResponse<T>>(path, { ...params, page, limit: MAX_PAGE_SIZE });
		results.push(...data.results);
		if (page >= data.pagination.lastPage) return results;
	}
}

export const logisticsService = {
	/** PDF or Excel of any list (with its filters) or document. */
	exportFile: async (path: string, format: ExportFormat, params?: object) => {
		const { data } = await apiClient.get<Blob>(`${BASE_PATH}/${path}/export/${format}/`, {
			params,
			responseType: 'blob',
			timeout: EXPORT_TIMEOUT_MS,
		});
		return data;
	},

	/** "Umumiy hisob PDF" of a cargo. Transport and customs are only printed, never saved. */
	cargoEstimatePdf: async (id: number, params: Record<string, string>) => {
		const { data } = await apiClient.get<Blob>(`${BASE_PATH}/cargo/${id}/estimate/pdf/`, {
			params,
			responseType: 'blob',
			timeout: EXPORT_TIMEOUT_MS,
		});
		return data;
	},

	products: (params?: LogisticsProductListParams) => get<PaginatedResponse<LogisticsProduct>>('product', params),
	allProducts: (params: LogisticsProductListParams) => getAll<LogisticsProduct>('product', params),
	createProduct: (payload: LogisticsProductPayload) => post<LogisticsProduct>('product', payload),
	updateProduct: (id: number, payload: Partial<LogisticsProductPayload>) =>
		patch<LogisticsProduct>(`product/${id}`, payload),
	deleteProduct: (id: number) => remove(`product/${id}`),

	cargos: (params?: CargoListParams) => get<PaginatedResponse<CargoListItem>>('cargo', params),
	cargo: (id: number) => get<CargoDetail>(`cargo/${id}`),
	createCargo: (payload: CargoPayload) => post<CargoDetail>('cargo', payload),
	updateCargo: (id: number, payload: CargoPayload) => put<CargoDetail>(`cargo/${id}`, payload),
	deleteCargo: (id: number) => remove(`cargo/${id}`),
	calculateCargo: (payload: CargoCalculatePayload) => post<CargoCalculateResponse>('cargo/calculate', payload),
	countCargo: (id: number, payload: CountPayload) => post<CountResponse<CargoDetail>>(`cargo/${id}/count`, payload),
	setShortagePayer: (id: number, shortage_payer: ShortagePayer) =>
		patch<unknown>(`cargo/${id}/shortage-payer`, { shortage_payer }),
	addCargoExpense: (id: number, payload: ExpensePayload) => post<unknown>(`cargo/${id}/expense`, payload),

	trips: (params?: TripListParams) => get<PaginatedResponse<TripListItem>>('trip', params),
	trip: (id: number) => get<TripDetail>(`trip/${id}`),
	createTrip: (payload: TripPayload) => post<TripDetail>('trip', payload),
	updateTrip: (id: number, payload: TripPayload) => put<TripDetail>(`trip/${id}`, payload),
	deleteTrip: (id: number) => remove(`trip/${id}`),
	calculateTrip: (payload: TripCalculatePayload) => post<TripCalculateResponse>('trip/calculate', payload),
	previewTripCount: (id: number, payload: CountPreviewPayload) =>
		post<{ products: CountPreviewProduct[] }>(`trip/${id}/count/preview`, payload),
	countTrip: (id: number, payload: CountPayload) => post<CountResponse<TripDetail>>(`trip/${id}/count`, payload),
	addTripExpense: (id: number, payload: ExpensePayload) => post<unknown>(`trip/${id}/expense`, payload),

	deleteTripCount: (id: number) => remove(`trip/${id}/count`),
	confirmTrip: (id: number, payload: ConfirmTripPayload) => post<TripDetail>(`trip/${id}/confirm`, payload),
	unconfirmTrip: (id: number) => remove(`trip/${id}/confirm`),
	deleteCargoCount: (id: number) => remove(`cargo/${id}/count`),
	updateExpense: (id: number, payload: ExpenseUpdatePayload) => patch<unknown>(`expense/${id}`, payload),
	deleteExpense: (id: number) => remove(`expense/${id}`),
	deleteResolution: (id: number) => remove(`resolution/${id}`),
	adjustments: (params?: AdjustmentListParams) => get<LogisticsAdjustmentResponse>('adjustment', params),

	stock: (params?: LogisticsStockListParams) => get<LogisticsStockResponse>('stock', params),
	allStock: (params: LogisticsStockListParams) => getAll<LogisticsStockItem>('stock', params),

	shortages: (params?: ShortageListParams) => get<PaginatedResponse<LogisticsShortage>>('shortage', params),
	resolveShortage: (id: number, payload: ResolveShortagePayload) => post<unknown>(`shortage/${id}/resolve`, payload),
	entries: (params?: EntryListParams) => get<PaginatedResponse<LogisticsEntry>>('entry', params),
	cost: (warehouseId: number) => get<LogisticsCost>(`cost/${warehouseId}`),

	debts: (params?: LogisticsDebtListParams) => get<LogisticsDebtResponse>('debt', params),
	payments: (params?: LogisticsPaymentListParams) => get<LogisticsPaymentResponse>('payment', params),
	createPayment: (payload: LogisticsPaymentPayload) => post<LogisticsPayment>('payment', payload),
	deletePayment: (id: number) => remove(`payment/${id}`),
};
