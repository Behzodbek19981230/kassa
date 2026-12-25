import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { warehouseTransferService } from '@/services/warehouse-transfer/warehouse-transfer.service';
import type {
	ValidateTransferItemPayload,
	WarehouseTransferBotListParams,
	WarehouseTransferConfirmationPayload,
	WarehouseTransferCreatePayload,
	WarehouseTransferListParams,
	WarehouseTransferUpdatePayload,
} from '@/services/warehouse-transfer/warehouse-transfer.types';

const warehouseTransferKeys = {
	all: ['warehouse-transfer'] as const,
	drafts: ['warehouse-transfer', 'drafts'] as const,
	list: (params?: WarehouseTransferListParams) => ['warehouse-transfer', 'list', params] as const,
	detail: (id: number) => ['warehouse-transfer', 'detail', id] as const,
	employees: (id: number) => ['warehouse-transfer', 'employees', id] as const,
	botMessages: (params?: WarehouseTransferBotListParams) => ['warehouse-transfer', 'bot-messages', params] as const,
	dispatchList: (id: number) => ['warehouse-transfer', 'dispatch-list', id] as const,
};

export function useWarehouseTransferListQuery(
	params?: WarehouseTransferListParams,
	options?: Partial<UseQueryOptions<Awaited<ReturnType<typeof warehouseTransferService.list>>>>,
) {
	return useQuery({
		queryKey: warehouseTransferKeys.list(params),
		queryFn: () => warehouseTransferService.list(params),
		placeholderData: (prev) => prev,
		...options,
	});
}

export function useWarehouseTransferQuery(id?: number) {
	return useQuery({
		queryKey: warehouseTransferKeys.detail(id ?? 0),
		queryFn: () => warehouseTransferService.get(id as number),
		enabled: typeof id === 'number',
	});
}

export function useWarehouseTransferDispatchListQuery(id?: number) {
	return useQuery({
		queryKey: warehouseTransferKeys.dispatchList(id ?? 0),
		queryFn: () => warehouseTransferService.dispatchList(id as number),
		enabled: typeof id === 'number',
	});
}

export function useValidateTransferItemMutation() {
	return useMutation({
		mutationFn: (payload: ValidateTransferItemPayload) => warehouseTransferService.validateItem(payload),
	});
}

export function useCreateWarehouseTransferMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: (payload: WarehouseTransferCreatePayload) => warehouseTransferService.create(payload),
		onSuccess: () => invalidate(),
	});
}

export function useWarehouseTransferDraftListQuery(enabled = true) {
	return useQuery({
		queryKey: warehouseTransferKeys.drafts,
		queryFn: () => warehouseTransferService.listDrafts({ page: 1, limit: 50 }),
		enabled,
	});
}

// Drafts, edits, confirmations and deletions all move stock, so the stock lists change with the transfers.
function useInvalidateTransferStock() {
	const queryClient = useQueryClient();
	return (deletedId?: number) => {
		queryClient.invalidateQueries({
			queryKey: warehouseTransferKeys.all,
			// A deleted transfer's open detail must not be refetched (404).
			predicate: ({ queryKey }) => !(deletedId !== undefined && queryKey[1] === 'detail' && queryKey[2] === deletedId),
		});
		queryClient.invalidateQueries({ queryKey: ['warehouse'] });
		queryClient.invalidateQueries({ queryKey: ['sklad-products'] });
	};
}

export function useCreateWarehouseTransferDraftMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: (payload: WarehouseTransferCreatePayload) => warehouseTransferService.createDraft(payload),
		onSuccess: () => invalidate(),
	});
}

export function useUpdateWarehouseTransferDraftMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: WarehouseTransferCreatePayload }) =>
			warehouseTransferService.updateDraft(id, payload),
		onSuccess: () => invalidate(),
	});
}

export function useDeleteWarehouseTransferDraftMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: (id: number) => warehouseTransferService.deleteDraft(id),
		onSuccess: () => invalidate(),
	});
}

export function useSendWarehouseTransferDraftMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: (id: number) => warehouseTransferService.sendDraft(id),
		onSuccess: () => invalidate(),
	});
}

export function useUpdateWarehouseTransferMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: WarehouseTransferUpdatePayload }) =>
			warehouseTransferService.update(id, payload),
		onSuccess: () => invalidate(),
	});
}

export function useUpdateWarehouseTransferNoteMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: ({ id, note }: { id: number; note: string }) => warehouseTransferService.updateNote(id, note),
		onSuccess: () => invalidate(),
	});
}

export function useDeleteWarehouseTransferMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: (id: number) => warehouseTransferService.remove(id),
		onSuccess: (_data, id) => invalidate(id),
	});
}

export function useConfirmWarehouseTransferMutation() {
	const invalidate = useInvalidateTransferStock();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: WarehouseTransferConfirmationPayload }) =>
			warehouseTransferService.confirm(id, payload),
		onSuccess: () => invalidate(),
	});
}

export function useTransferEmployeesQuery(id: number) {
	return useQuery({
		queryKey: warehouseTransferKeys.employees(id),
		queryFn: () => warehouseTransferService.listEmployees(id),
		// The selection starts from who is assigned now, so an old list must never be shown first.
		gcTime: 0,
	});
}

export function useAssignTransferEmployeesMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, employees }: { id: number; employees: number[] }) =>
			warehouseTransferService.assignEmployees(id, employees),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseTransferKeys.all }),
	});
}

export function useTransferBotMessagesQuery(params: WarehouseTransferBotListParams) {
	return useQuery({
		queryKey: warehouseTransferKeys.botMessages(params),
		queryFn: () => warehouseTransferService.listBotMessages(params),
		placeholderData: (prev) => prev,
		// The bot works in the background: follow it until nothing is queued or being deleted.
		refetchInterval: (query) =>
			query.state.data?.results.some((row) =>
				row.employees.some((e) => e.bot_status === 'queued' || e.bot_status === 'deleting'),
			)
				? 4000
				: false,
	});
}

export function useTransferBotActionMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ action, id, employees }: { action: 'send' | 'delete'; id: number; employees?: number[] }) =>
			action === 'send'
				? warehouseTransferService.sendBotMessages(id, employees)
				: warehouseTransferService.deleteBotMessages(id, employees),
		onSettled: () => queryClient.invalidateQueries({ queryKey: ['warehouse-transfer', 'bot-messages'] }),
	});
}
