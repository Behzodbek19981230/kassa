import { apiClient } from '@/services/api/client';
import type { ListParams, PaginatedResponse } from '@/services/api/types';
import type {
	CancelledPenalty,
	CheckDocumentListResponse,
	CheckDocumentParams,
	CheckDocumentPayload,
	CheckEmployeeParams,
	CheckEmployeeResponse,
	CheckItem,
	CheckItemFilters,
	CheckItemListResponse,
	CheckItemPayload,
	CheckModelFilters,
	CheckModelListResponse,
	CheckModelResult,
	CheckMovement,
	CheckProduct,
	StockCheck,
	StockCheckFilters,
	StockCheckPayload,
} from '@/services/stock-check/stock-check.types';

const BASE_PATH = '/stock-check';

/** Files, and requests that touch every product of a sklad or a model, take the backend longer than usual. */
const LONG_TIMEOUT_MS = 120_000;

async function get<T>(path: string, params?: object) {
	const { data } = await apiClient.get<T>(`${BASE_PATH}/${path}`, { params });
	return data;
}

async function post<T>(path: string, payload: object = {}) {
	const { data } = await apiClient.post<T>(`${BASE_PATH}/${path}`, payload, { timeout: LONG_TIMEOUT_MS });
	return data;
}

export const stockCheckService = {
	/** `path`: '' for the list of checks, `4` for a check, `4/model/7` for one model of it. */
	exportFile: async (path: string, format: 'pdf' | 'xlsx', params?: object) => {
		const { data } = await apiClient.get<Blob>(
			`${BASE_PATH}/${path && `${path}/`}export/${format === 'xlsx' ? 'excel' : format}/`,
			{ params, responseType: 'blob', timeout: LONG_TIMEOUT_MS },
		);
		return data;
	},

	list: (params: StockCheckFilters & ListParams) => get<PaginatedResponse<StockCheck>>('', params),
	get: (id: number) => get<StockCheck>(`${id}/`),
	create: (payload: StockCheckPayload) => post<StockCheck>('', payload),
	updateNote: async (id: number, note: string) => {
		await apiClient.patch(`${BASE_PATH}/${id}/`, { note });
	},
	remove: async (id: number) => {
		await apiClient.delete(`${BASE_PATH}/${id}/`);
	},
	close: (id: number) => post<unknown>(`${id}/close/`),

	models: (id: number, params: CheckModelFilters & ListParams) =>
		get<CheckModelListResponse>(`${id}/model/`, params),
	modelResult: (id: number, brand: number) => get<CheckModelResult>(`${id}/model/${brand}/`),
	finishModel: (id: number, brand: number) => post<CheckModelResult>(`${id}/model/${brand}/finish/`),

	items: (id: number, brand: number, params: CheckItemFilters & ListParams) =>
		get<CheckItemListResponse>(`${id}/model/${brand}/item/`, params),
	saveItem: async (id: number, skladProduct: number, payload: CheckItemPayload) => {
		const { data } = await apiClient.put<CheckItem>(`${BASE_PATH}/${id}/item/${skladProduct}/`, payload);
		return data;
	},
	movement: (id: number, skladProduct: number) => get<CheckMovement>(`${id}/item/${skladProduct}/movement/`),

	products: (id: number, brand: number, search: string) =>
		get<CheckProduct[]>(`${id}/model/${brand}/product/`, { search: search || undefined }),
	addProduct: (id: number, brand: number, warehouse: number) =>
		post<{ sklad_product: number }>(`${id}/model/${brand}/product/`, { warehouse }),

	employees: (params: CheckEmployeeParams) => get<CheckEmployeeResponse>('employee/', params),

	documents: (id: number, params: CheckDocumentParams) => get<CheckDocumentListResponse>(`${id}/document/`, params),
	markDocuments: (id: number, payload: CheckDocumentPayload) => post<{ changed: number }>(`${id}/document/`, payload),

	cancelledPenalties: async (params: { user: number; year: number; month: number }) => {
		// The guide doesn't say whether this list is paginated like the others.
		const data = await get<PaginatedResponse<CancelledPenalty> | CancelledPenalty[]>('cancelled-penalty/', params);
		return Array.isArray(data) ? data : data.results;
	},
};
