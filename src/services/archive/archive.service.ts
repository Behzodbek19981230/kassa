import { isAxiosError } from 'axios';
import { apiClient } from '@/services/api/client';
import type { PaginatedResponse } from '@/services/api/types';
import type { ArchivePreview, ArchiveResource, ArchiveResult } from '@/services/archive/archive.types';

export const archiveService = {
	list: async <T>(resource: ArchiveResource, params: object) => {
		const { data } = await apiClient.get<PaginatedResponse<T>>(`/${resource}/`, {
			params: { ...params, archived: true },
		});
		return data;
	},
	preview: async (resource: ArchiveResource, id: number) => {
		const { data } = await apiClient.get<ArchivePreview>(`/${resource}/${id}/archive-preview/`);
		return data;
	},
	archive: async (resource: ArchiveResource, id: number) => {
		const { data } = await apiClient.delete<ArchiveResult>(`/${resource}/${id}/`, { params: { confirm: true } });
		return data;
	},
	restore: async (resource: ArchiveResource, id: number) => {
		const { data } = await apiClient.post<ArchiveResult>(`/${resource}/${id}/restore/`);
		return data;
	},
};

/** Body of a refused request; archive errors carry a stable `code`. */
export function archiveErrorBody<T extends object = object>(err: unknown) {
	if (!isAxiosError(err) || !err.response?.data || typeof err.response.data !== 'object') return undefined;
	return err.response.data as { code?: string; message?: string } & Partial<T>;
}
