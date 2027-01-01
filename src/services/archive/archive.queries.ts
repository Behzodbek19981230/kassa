import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { archiveService } from '@/services/archive/archive.service';
import type { ArchiveResource } from '@/services/archive/archive.types';

/** The first part of each resource's query keys, so its own mutations refresh the archive list too. */
const KEYS: Record<ArchiveResource, string> = {
	brand: 'brands',
	'product-category': 'product-categories',
	'brand-size': 'brand-sizes',
	warehouse: 'warehouse',
};

/** Archiving and restoring carry over to the records above and below, so all of them are reloaded. */
export function invalidateArchivable(queryClient: QueryClient) {
	for (const key of [...Object.values(KEYS), 'sklad-products', 'brand']) {
		void queryClient.invalidateQueries({ queryKey: [key] });
	}
}

export function useArchivedListQuery<T>(resource: ArchiveResource, params: object) {
	return useQuery({
		queryKey: [KEYS[resource], 'archive', params],
		queryFn: () => archiveService.list<T>(resource, params),
		placeholderData: (prev) => prev,
	});
}

/** Never cached: stock may have arrived since the last look. */
export function useArchivePreviewQuery(resource: ArchiveResource, id: number) {
	return useQuery({
		queryKey: ['archive-preview', resource, id],
		queryFn: () => archiveService.preview(resource, id),
		gcTime: 0,
		retry: false,
	});
}

export function useArchiveMutation(resource: ArchiveResource) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => archiveService.archive(resource, id),
		onSuccess: () => invalidateArchivable(queryClient),
	});
}

export function useRestoreMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ resource, id }: { resource: ArchiveResource; id: number }) => archiveService.restore(resource, id),
		// After a refusal too: "already restored" means the list on screen is stale.
		onSettled: () => invalidateArchivable(queryClient),
	});
}
