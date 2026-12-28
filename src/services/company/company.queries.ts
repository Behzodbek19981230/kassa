import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { companyService } from '@/services/company/company.service';
import type { PaginatedResponse } from '@/services/api/types';
import type { Company, CompanyListParams, CompanyPayload } from '@/services/company/company.types';

const companyKeys = {
	all: ['companies'] as const,
	list: (params?: CompanyListParams) => ['companies', 'list', params] as const,
	detail: (id: number) => ['companies', 'detail', id] as const,
};

export function useCompanyListQuery(params?: CompanyListParams, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: companyKeys.list(params),
		queryFn: () => companyService.list(params),
		placeholderData: (prev) => prev,
		enabled: options?.enabled,
	});
}

export function useCompanyQuery(id?: number | null) {
	return useQuery({
		queryKey: companyKeys.detail(id ?? 0),
		queryFn: () => companyService.get(id as number),
		enabled: typeof id === 'number',
	});
}

export function useCreateCompanyMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ payload, logo }: { payload: CompanyPayload; logo?: File | null }) =>
			companyService.create(payload, logo),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: companyKeys.all });
		},
	});
}

export function useUpdateCompanyMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, payload, logo }: { id: number; payload: CompanyPayload; logo?: File | null }) =>
			companyService.update(id, payload, logo),
		onSuccess: (saved) => {
			// The backend cleans `employee_responsibilities`: put the saved company in the lists right away, so a form
			// reopened before the refetch starts from the stored text.
			queryClient.setQueriesData<PaginatedResponse<Company>>({ queryKey: [...companyKeys.all, 'list'] }, (list) =>
				list && { ...list, results: list.results.map((c) => (c.id === saved.id ? { ...c, ...saved } : c)) },
			);
			queryClient.invalidateQueries({ queryKey: companyKeys.all });
		},
	});
}

export function useDeleteCompanyMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => companyService.remove(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: companyKeys.all });
		},
	});
}
