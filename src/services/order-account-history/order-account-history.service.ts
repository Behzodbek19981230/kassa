import { apiClient, API_BASE_URL } from '@/services/api/client';
import type { PaginatedResponse } from '@/services/api/types';
import type {
	AssignOrderEmployeesResponse,
	MarkTypeSkladReadyResponse,
	OrderAccountHistoryChangeLogsParams,
	OrderAccountHistoryChangeLogsResponse,
	OrderAccountHistoryDraftDeleteResponse,
	OrderAccountHistoryDraftListParams,
	OrderAccountHistoryDraftListResponse,
	OrderAccountHistoryGroupedListParams,
	OrderAccountHistoryGroupedResponse,
	OrderAccountHistoryHardDeleteResponse,
	OrderAccountHistoryItem,
	OrderAccountHistoryListParams,
	OrderAccountHistoryProductsResponse,
	OrderAccountHistoryReturnResponse,
	OrderAccountHistoryUpdatePayload,
	OrderAccountHistoryUpdateSalePayload,
	OrderAccountHistoryUpdateSaleResponse,
	OrderAccountHistoryUpdateStatusPayload,
	OrderAndDebtListParams,
	OrderAndDebtResponse,
	OrderAssignableEmployee,
	OrderBotMessage,
	OrderBotMessageListParams,
	OrderBotMessageListResponse,
	PayDebtPayload,
} from '@/services/order-account-history/order-account-history.types';

const API_PATH_PREFIX = new URL(API_BASE_URL).pathname.replace(/\/$/, '');

function toApiPath(url: string) {
	return url.startsWith(API_PATH_PREFIX) ? url.slice(API_PATH_PREFIX.length) : url;
}

export const orderAccountHistoryService = {
	list: async (params?: OrderAccountHistoryListParams) => {
		const { data } = await apiClient.get<PaginatedResponse<OrderAccountHistoryItem>>('/order-account-history/', {
			params,
		});
		return data;
	},
	listGrouped: async (params?: OrderAccountHistoryGroupedListParams) => {
		const { data } = await apiClient.get<OrderAccountHistoryGroupedResponse>('/order-account-history/grouped/', {
			params,
		});
		return data;
	},
	get: async (id: number) => {
		const { data } = await apiClient.get<OrderAccountHistoryItem>(`/order-account-history/${id}/`);
		return data;
	},
	update: async (id: number, payload: OrderAccountHistoryUpdatePayload) => {
		const { data } = await apiClient.put<OrderAccountHistoryItem>(`/order-account-history/${id}/`, payload);
		return data;
	},
	updateStatus: async (id: number, payload: OrderAccountHistoryUpdateStatusPayload) => {
		const { data } = await apiClient.patch<OrderAccountHistoryItem>(`/order-account-history/${id}/`, payload);
		return data;
	},
	/** `typeSklad` is the `type_sklad` of a `status_order_parts` entry. */
	markTypeSkladReady: async (id: number, typeSklad: number) => {
		const { data } = await apiClient.post<MarkTypeSkladReadyResponse>(
			`/order-account-history/${id}/type-sklad/${typeSklad}/ready/`,
		);
		return data;
	},
	reopenTypeSklad: async (id: number, typeSklad: number) => {
		await apiClient.post(`/order-account-history/${id}/type-sklad/${typeSklad}/reopen/`);
	},
	/** Who one part of the order may be assigned to: the sklad part or the store part. */
	listEmployees: async (id: number, isSklad: boolean) => {
		const { data } = await apiClient.get<{ results: OrderAssignableEmployee[] }>(
			`/order-account-history/${id}/employees/`,
			{ params: { is_sklad: isSklad } },
		);
		return data.results;
	},
	// `employees` is always the part's full list, for the first assignment and for later changes alike.
	// `is_sklad` belongs in the URL, not in the body.
	assignEmployees: async (id: number, isSklad: boolean, employees: number[]) => {
		const { data } = await apiClient.post<AssignOrderEmployeesResponse>(
			`/order-account-history/${id}/employees/`,
			{ employees },
			{ params: { is_sklad: isSklad } },
		);
		return data;
	},
	listBotMessages: async (params: OrderBotMessageListParams) => {
		const { data } = await apiClient.get<OrderBotMessageListResponse>('/order-account-history/bot-messages/', {
			params,
		});
		return data;
	},
	/** Sends the picture again as a new message; the old one goes once the new one has arrived. */
	sendBotMessage: async (id: number) => {
		const { data } = await apiClient.post<OrderBotMessage>(`/order-account-history/bot-messages/${id}/send/`);
		return data;
	},
	deleteBotMessage: async (id: number) => {
		const { data } = await apiClient.post<OrderBotMessage>(`/order-account-history/bot-messages/${id}/delete/`);
		return data;
	},
	updateSale: async (id: number, payload: OrderAccountHistoryUpdateSalePayload) => {
		const { data } = await apiClient.patch<OrderAccountHistoryUpdateSaleResponse>(
			`/order-account-history/${id}/update-sale/`,
			payload,
		);
		return data;
	},
	getProducts: async (id: number) => {
		const { data } = await apiClient.get<OrderAccountHistoryProductsResponse>(`/order-account-history/${id}/products/`);
		return data;
	},
	getChangeLogs: async (id: number, params?: OrderAccountHistoryChangeLogsParams) => {
		const { data } = await apiClient.get<OrderAccountHistoryChangeLogsResponse>(
			`/order-account-history/${id}/change-logs/`,
			{ params },
		);
		return data;
	},
	listOrderAndDebt: async (params?: OrderAndDebtListParams) => {
		const { data } = await apiClient.get<OrderAndDebtResponse>('/order-account-history/order-and-debt/', {
			params,
		});
		return data;
	},
	printByUrl: async (url: string) => {
		const { data } = await apiClient.get(toApiPath(url), { responseType: 'blob' });
		return data as Blob;
	},
	exportExcel: async (id: number) => {
		const { data } = await apiClient.get(`/order-account-history/${id}/export-excel`, { responseType: 'blob' });
		return data as Blob;
	},
	payDebt: async (payload: PayDebtPayload) => {
		const { data } = await apiClient.post<unknown>('/order-account-history/pay-debt/', payload);
		return data;
	},
	listDraftGrouped: async (params?: OrderAccountHistoryDraftListParams) => {
		const { data } = await apiClient.get<OrderAccountHistoryDraftListResponse>(
			'/order-account-history/grouped/draft/',
			{ params },
		);
		return data;
	},
	draftDelete: async (id: number) => {
		const { data } = await apiClient.delete<OrderAccountHistoryDraftDeleteResponse>(
			`/order-account-history/${id}/draft-delete/`,
		);
		return data;
	},
	returnFromDraft: async (id: number) => {
		const { data } = await apiClient.post<OrderAccountHistoryReturnResponse>(`/order-account-history/${id}/return/`);
		return data;
	},
	hardDelete: async (id: number) => {
		const { data } = await apiClient.delete<OrderAccountHistoryHardDeleteResponse>(
			`/order-account-history/${id}/hard-delete/`,
		);
		return data;
	},
};
