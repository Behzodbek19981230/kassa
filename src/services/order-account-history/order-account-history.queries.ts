import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { refreshReceiptStatuses } from '@/services/telegram-receipt/telegram-receipt.queries';
import { orderAccountHistoryService } from '@/services/order-account-history/order-account-history.service';
import type {
	OrderTypeSkladStatusPart,
	OrderAccountHistoryDraftListParams,
	OrderAccountHistoryGroupedListParams,
	OrderAccountHistoryListParams,
	OrderAccountHistoryUpdatePayload,
	OrderAccountHistoryUpdateSalePayload,
	OrderAccountHistoryUpdateStatusPayload,
	OrderAndDebtListParams,
	OrderBotMessageListParams,
	PayDebtPayload,
} from '@/services/order-account-history/order-account-history.types';

const orderAccountHistoryKeys = {
	all: ['order-account-history'] as const,
	list: (params?: OrderAccountHistoryListParams) => ['order-account-history', 'list', params] as const,
	groupedList: (params?: OrderAccountHistoryGroupedListParams) =>
		['order-account-history', 'grouped-list', params] as const,
	draftGroupedList: (params?: OrderAccountHistoryDraftListParams) =>
		['order-account-history', 'draft-grouped-list', params] as const,
	detail: (id?: number) => ['order-account-history', 'detail', id] as const,
	detailProducts: (id?: number) => ['order-account-history', 'detail-products', id] as const,
	changeLogs: (id?: number) => ['order-account-history', 'change-logs', id] as const,
	orderAndDebt: (params?: OrderAndDebtListParams) => ['order-account-history', 'order-and-debt', params] as const,
	employees: (id: number, isSklad: boolean) => ['order-account-history', 'employees', id, isSklad] as const,
	botMessages: (params?: OrderBotMessageListParams) => ['order-account-history', 'bot-messages', params] as const,
};

export function useOrderAccountHistoryListQuery(params?: OrderAccountHistoryListParams) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.list(params),
		queryFn: () => orderAccountHistoryService.list(params),
		placeholderData: (prev) => prev,
	});
}

export function useOrderAccountHistoryGroupedListQuery(params?: OrderAccountHistoryGroupedListParams) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.groupedList(params),
		queryFn: () => orderAccountHistoryService.listGrouped(params),
		placeholderData: (prev) => prev,
	});
}

export function useOrderAccountHistoryDraftGroupedListQuery(params?: OrderAccountHistoryDraftListParams) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.draftGroupedList(params),
		queryFn: () => orderAccountHistoryService.listDraftGrouped(params),
		placeholderData: (prev) => prev,
	});
}

/** How many orders sit in "Buyurtma Karzinka" (the sidebar badge). Under the same key prefix, so every order mutation refreshes it. */
export function useOrderAccountHistoryDraftCountQuery(enabled: boolean) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.draftGroupedList({ page: 1, limit: 1 }),
		queryFn: () => orderAccountHistoryService.listDraftGrouped({ page: 1, limit: 1 }),
		select: (data) => data.pagination.total,
		enabled,
		refetchInterval: 60_000,
	});
}

export function useOrderAccountHistoryQuery(id?: number) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.detail(id),
		queryFn: () => orderAccountHistoryService.get(id!),
		enabled: id !== undefined,
	});
}

export function useOrderAccountHistoryProductsQuery(id?: number) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.detailProducts(id),
		queryFn: () => orderAccountHistoryService.getProducts(id!),
		enabled: id !== undefined,
	});
}

const CHANGE_LOGS_PAGE_SIZE = 20;

export function useOrderAccountHistoryChangeLogsQuery(id?: number, enabled = true) {
	return useInfiniteQuery({
		queryKey: orderAccountHistoryKeys.changeLogs(id),
		queryFn: ({ pageParam }) =>
			orderAccountHistoryService.getChangeLogs(id!, { page: pageParam, limit: CHANGE_LOGS_PAGE_SIZE }),
		initialPageParam: 1,
		getNextPageParam: (lastPage) =>
			lastPage.pagination.currentPage < lastPage.pagination.lastPage
				? lastPage.pagination.currentPage + 1
				: undefined,
		enabled: enabled && id !== undefined,
	});
}

export function useOrderAndDebtListQuery(params?: OrderAndDebtListParams) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.orderAndDebt(params),
		queryFn: () => orderAccountHistoryService.listOrderAndDebt(params),
		placeholderData: (prev) => prev,
	});
}

export function useUpdateOrderAccountHistoryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: OrderAccountHistoryUpdatePayload }) =>
			orderAccountHistoryService.update(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useUpdateOrderAccountHistoryStatusMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: OrderAccountHistoryUpdateStatusPayload }) =>
			orderAccountHistoryService.updateStatus(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useMarkTypeSkladReadyMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ orderId, part }: { orderId: number; part: OrderTypeSkladStatusPart }) =>
			orderAccountHistoryService.markTypeSkladReady(orderId, part.type_sklad),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useReopenTypeSkladMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ orderId, part }: { orderId: number; part: OrderTypeSkladStatusPart }) =>
			orderAccountHistoryService.reopenTypeSklad(orderId, part.type_sklad),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useOrderEmployeesQuery(id: number, isSklad: boolean) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.employees(id, isSklad),
		queryFn: () => orderAccountHistoryService.listEmployees(id, isSklad),
		// The selection starts from who is assigned now, so an old list must never be shown first.
		gcTime: 0,
	});
}

export function useAssignOrderEmployeesMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, isSklad, employees }: { id: number; isSklad: boolean; employees: number[] }) =>
			orderAccountHistoryService.assignEmployees(id, isSklad, employees),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useOrderBotMessagesQuery(params: OrderBotMessageListParams) {
	return useQuery({
		queryKey: orderAccountHistoryKeys.botMessages(params),
		queryFn: () => orderAccountHistoryService.listBotMessages(params),
		placeholderData: (prev) => prev,
		// The bot works in the background: follow it until nothing is queued or being deleted.
		refetchInterval: (query) =>
			query.state.data?.results.some((m) => m.state === 'queued' || m.state === 'deleting') ? 4000 : false,
	});
}

export function useOrderBotActionMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ action, id }: { action: 'send' | 'delete'; id: number }) =>
			action === 'send'
				? orderAccountHistoryService.sendBotMessage(id)
				: orderAccountHistoryService.deleteBotMessage(id),
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function useUpdateSaleOrderAccountHistoryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: OrderAccountHistoryUpdateSalePayload }) =>
			orderAccountHistoryService.updateSale(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
		},
	});
}

export function usePayDebtMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: PayDebtPayload) => orderAccountHistoryService.payDebt(payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
			queryClient.invalidateQueries({ queryKey: ['clients'] });
			queryClient.invalidateQueries({ queryKey: ['debt-repayments'] });
		},
	});
}

function invalidateAfterDraftAction(queryClient: ReturnType<typeof useQueryClient>) {
	refreshReceiptStatuses(queryClient);
	queryClient.invalidateQueries({ queryKey: orderAccountHistoryKeys.all });
	queryClient.invalidateQueries({ queryKey: ['clients'] });
	queryClient.invalidateQueries({ queryKey: ['warehouse'] });
}

export function useDraftDeleteOrderAccountHistoryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => orderAccountHistoryService.draftDelete(id),
		onSuccess: () => invalidateAfterDraftAction(queryClient),
	});
}

export function useReturnOrderAccountHistoryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => orderAccountHistoryService.returnFromDraft(id),
		onSuccess: () => invalidateAfterDraftAction(queryClient),
	});
}

export function useHardDeleteOrderAccountHistoryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => orderAccountHistoryService.hardDelete(id),
		onSuccess: () => {
			invalidateAfterDraftAction(queryClient);
			// The backend writes an audit row on hard delete, so "O'chirilgan buyurtmalar tarixi" changes too.
			queryClient.invalidateQueries({ queryKey: ['order-delete-history'] });
		},
	});
}
