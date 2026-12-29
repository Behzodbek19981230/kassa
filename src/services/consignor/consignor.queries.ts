import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { consignorService } from '@/services/consignor/consignor.service';
import type { ConsignorListParams, ConsignorPayload } from '@/services/consignor/consignor.types';

const consignorKeys = {
	all: ['consignors'] as const,
	list: (params?: ConsignorListParams) => ['consignors', 'list', params] as const,
	detail: (id: number) => ['consignors', 'detail', id] as const,
};

export function useConsignorListQuery(params?: ConsignorListParams) {
	return useQuery({
		queryKey: consignorKeys.list(params),
		queryFn: () => consignorService.list(params),
		placeholderData: (prev) => prev,
	});
}

/** How many consignors a country has. */
export function useConsignorCountQuery(country?: number) {
	return useQuery({
		queryKey: [...consignorKeys.all, 'count', country],
		queryFn: async () => (await consignorService.list({ country, limit: 1 })).pagination.total,
		enabled: country !== undefined,
	});
}

export function useConsignorQuery(id?: number) {
	return useQuery({
		queryKey: consignorKeys.detail(id ?? 0),
		queryFn: () => consignorService.get(id as number),
		enabled: typeof id === 'number',
	});
}

export function useCreateConsignorMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: ConsignorPayload) => consignorService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: consignorKeys.all });
		},
	});
}

export function useUpdateConsignorMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload }: { id: number; payload: ConsignorPayload }) => consignorService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: consignorKeys.all });
		},
	});
}

export function useDeleteConsignorMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => consignorService.remove(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: consignorKeys.all });
		},
	});
}
