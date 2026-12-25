import { apiClient } from '@/services/api/client';
import type { ListParams, PaginatedResponse } from '@/services/api/types';
import type {
	ValidateTransferItemPayload,
	ValidateTransferItemResponse,
	WarehouseTransfer,
	WarehouseTransferAssignableEmployee,
	WarehouseTransferBotActionResponse,
	WarehouseTransferBotListParams,
	WarehouseTransferBotListResponse,
	WarehouseTransferConfirmationPayload,
	WarehouseTransferCreatePayload,
	WarehouseTransferDetail,
	WarehouseTransferDispatchList,
	WarehouseTransferListParams,
	WarehouseTransferUpdatePayload,
} from '@/services/warehouse-transfer/warehouse-transfer.types';

export const warehouseTransferService = {
	validateItem: async (payload: ValidateTransferItemPayload) => {
		const { data } = await apiClient.post<ValidateTransferItemResponse>(
			'/warehouse-transfer/validate-item/',
			payload,
		);
		return data;
	},
	create: async (payload: WarehouseTransferCreatePayload) => {
		const { data } = await apiClient.post<WarehouseTransferDetail>('/warehouse-transfer/', payload);
		return data;
	},
	// Draft (karzinka): reserves the sender's stock until it is sent, edited or deleted (auto-removed after 1 hour).
	createDraft: async (payload: WarehouseTransferCreatePayload) => {
		const { data } = await apiClient.post<WarehouseTransferDetail>('/warehouse-transfer/drafts/', payload);
		return data;
	},
	listDrafts: async (params?: ListParams) => {
		const { data } = await apiClient.get<PaginatedResponse<WarehouseTransfer>>('/warehouse-transfer/drafts/', {
			params,
		});
		return data;
	},
	getDraft: async (id: number) => {
		const { data } = await apiClient.get<WarehouseTransferDetail>(`/warehouse-transfer/drafts/${id}/`);
		return data;
	},
	updateDraft: async (id: number, payload: WarehouseTransferCreatePayload) => {
		const { data } = await apiClient.put<WarehouseTransferDetail>(`/warehouse-transfer/drafts/${id}/`, payload);
		return data;
	},
	deleteDraft: async (id: number) => {
		await apiClient.delete(`/warehouse-transfer/drafts/${id}/`);
	},
	sendDraft: async (id: number) => {
		const { data } = await apiClient.post<WarehouseTransferDetail>(`/warehouse-transfer/drafts/${id}/send/`, {});
		return data;
	},
	list: async (params?: WarehouseTransferListParams) => {
		const { data } = await apiClient.get<PaginatedResponse<WarehouseTransfer>>('/warehouse-transfer/', { params });
		return data;
	},
	get: async (id: number) => {
		const { data } = await apiClient.get<WarehouseTransferDetail>(`/warehouse-transfer/${id}/`);
		return data;
	},
	update: async (id: number, payload: WarehouseTransferUpdatePayload) => {
		const { data } = await apiClient.put<WarehouseTransferDetail>(`/warehouse-transfer/${id}/`, payload);
		return data;
	},
	// Only the note: the items (and the stock) stay untouched.
	updateNote: async (id: number, note: string) => {
		const { data } = await apiClient.patch<WarehouseTransferDetail>(`/warehouse-transfer/${id}/`, { note });
		return data;
	},
	remove: async (id: number) => {
		await apiClient.delete(`/warehouse-transfer/${id}/`);
	},
	confirm: async (id: number, payload: WarehouseTransferConfirmationPayload) => {
		const { data } = await apiClient.post<WarehouseTransferDetail>(`/warehouse-transfer/${id}/confirmation/`, payload);
		return data;
	},
	// Who may be assigned to the transfer (not paginated).
	listEmployees: async (id: number) => {
		const { data } = await apiClient.get<{ results: WarehouseTransferAssignableEmployee[] }>(
			`/warehouse-transfer/${id}/employees/`,
		);
		return data.results;
	},
	// `employees` is always the full list, for the first assignment and for later changes alike.
	assignEmployees: async (id: number, employees: number[]) => {
		const { data } = await apiClient.post<WarehouseTransferDetail>(`/warehouse-transfer/${id}/employees/`, {
			employees,
		});
		return data;
	},
	listBotMessages: async (params?: WarehouseTransferBotListParams) => {
		const { data } = await apiClient.get<WarehouseTransferBotListResponse>('/warehouse-transfer/bot-messages/', {
			params,
		});
		return data;
	},
	// Without `employees` both bot actions apply to everyone the transfer is assigned to.
	sendBotMessages: async (id: number, employees?: number[]) => {
		const { data } = await apiClient.post<WarehouseTransferBotActionResponse>(
			`/warehouse-transfer/${id}/bot-messages/send/`,
			{ employees },
		);
		return data;
	},
	deleteBotMessages: async (id: number, employees?: number[]) => {
		const { data } = await apiClient.post<WarehouseTransferBotActionResponse>(
			`/warehouse-transfer/${id}/bot-messages/delete/`,
			{ employees },
		);
		return data;
	},
	print: async (id: number) => {
		const { data } = await apiClient.get(`/warehouse-transfer/${id}/print/`, { responseType: 'blob' });
		return data as Blob;
	},
	dispatchList: async (id: number) => {
		const { data } = await apiClient.get<WarehouseTransferDispatchList>(`/warehouse-transfer/${id}/dispatch-list/`);
		return data;
	},
	printDispatchList: async (id: number) => {
		const { data } = await apiClient.get(`/warehouse-transfer/${id}/dispatch-list/print/`, {
			responseType: 'blob',
		});
		return data as Blob;
	},
};
