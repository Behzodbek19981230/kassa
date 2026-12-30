import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { refreshReceiptStatuses } from '@/services/telegram-receipt/telegram-receipt.queries';
import { vozvratService } from '@/services/vozvrat/vozvrat.service';
import type {
	VozvratCalculatePayload,
	VozvratConfirmPayload,
	VozvratOrderListParams,
	VozvratOrderUpdatePayload,
	VozvratOrderUpdateStatusPayload,
	VozvratProductsParams,
	VozvratUpdateVozvratPayload,
} from '@/services/vozvrat/vozvrat.types';

export function useVozvratOrderListQuery(params?: VozvratOrderListParams) {
	return useQuery({
		queryKey: ['vozvrat', 'list', params],
		queryFn: () => vozvratService.list(params),
		placeholderData: (prev) => prev,
	});
}

export function useVozvratOrderQuery(id?: number) {
	return useQuery({
		queryKey: ['vozvrat', 'detail', id],
		queryFn: () => vozvratService.get(id!),
		enabled: id !== undefined,
	});
}

export function useVozvratOrderProductsQuery(id?: number) {
	return useQuery({
		queryKey: ['vozvrat', 'order-products', id],
		queryFn: () => vozvratService.getOrderProducts(id!),
		enabled: id !== undefined,
	});
}

export function useVozvratProductsQuery(params: VozvratProductsParams | undefined) {
	return useQuery({
		queryKey: ['vozvrat', 'products', params],
		queryFn: () => vozvratService.getProducts(params!),
		enabled: Boolean(params?.client_id),
		placeholderData: (prev) => prev,
	});
}

export function useVozvratCalculateMutation() {
	return useMutation({
		mutationFn: (payload: VozvratCalculatePayload) => vozvratService.calculate(payload),
	});
}

export function useVozvratConfirmMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: VozvratConfirmPayload) => vozvratService.confirm(payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
			queryClient.invalidateQueries({ queryKey: ['clients'] });
			queryClient.invalidateQueries({ queryKey: ['order-account-history'] });
		},
	});
}

export function useUpdateVozvratOrderMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: VozvratOrderUpdatePayload }) =>
			vozvratService.update(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
		},
	});
}

export function useUpdateVozvratOrderStatusMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: VozvratOrderUpdateStatusPayload }) =>
			vozvratService.updateStatus(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
		},
	});
}

export function useConfirmVozvratOrderMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => vozvratService.confirmOrder(id),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
			queryClient.invalidateQueries({ queryKey: ['clients'] });
			queryClient.invalidateQueries({ queryKey: ['order-account-history'] });
		},
	});
}

export function useReviewVozvratOrderMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => vozvratService.review(id),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
		},
	});
}

export function useUpdateVozvratSaleMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: VozvratUpdateVozvratPayload }) =>
			vozvratService.updateVozvrat(id, payload),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
			queryClient.invalidateQueries({ queryKey: ['clients'] });
			queryClient.invalidateQueries({ queryKey: ['order-account-history'] });
		},
	});
}

export function useDeleteVozvratOrderMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => vozvratService.remove(id),
		onSuccess: () => {
			refreshReceiptStatuses(queryClient);
			queryClient.invalidateQueries({ queryKey: ['vozvrat'] });
		},
	});
}
