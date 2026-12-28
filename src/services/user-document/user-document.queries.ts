import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userDocumentService } from '@/services/user-document/user-document.service';
import type { UserDocumentListParams, UserDocumentPayload } from '@/services/user-document/user-document.types';

const userDocumentKeys = {
	all: ['user-documents'] as const,
	list: (params: UserDocumentListParams) => ['user-documents', 'list', params] as const,
};

export function useUserDocumentListQuery(params: UserDocumentListParams, enabled = true) {
	return useQuery({
		queryKey: userDocumentKeys.list(params),
		queryFn: () => userDocumentService.list(params),
		// Keeps the page on screen while the next one loads, but never another employee's documents.
		placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[2].user === params.user ? prev : undefined),
		enabled,
	});
}

export function useCreateUserDocumentMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: UserDocumentPayload) => userDocumentService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: userDocumentKeys.all });
		},
	});
}

export function useDeleteUserDocumentMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => userDocumentService.remove(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: userDocumentKeys.all });
		},
	});
}
