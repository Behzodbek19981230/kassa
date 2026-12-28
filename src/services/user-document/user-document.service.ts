import { apiClient } from '@/services/api/client';
import type { PaginatedResponse } from '@/services/api/types';
import type { UserDocument, UserDocumentListParams, UserDocumentPayload } from '@/services/user-document/user-document.types';

/** Files are up to 10 MB: the default 30 s is too short for a slow connection. */
const FILE_TIMEOUT = 120_000;

export const userDocumentService = {
	list: async (params: UserDocumentListParams) => {
		const { data } = await apiClient.get<PaginatedResponse<UserDocument>>('/user-document/', { params });
		return data;
	},
	create: async (payload: UserDocumentPayload) => {
		const formData = new FormData();
		formData.append('user', String(payload.user));
		formData.append('name', payload.name);
		formData.append('file', payload.file);
		const { data } = await apiClient.post<UserDocument>('/user-document/', formData, {
			headers: { 'Content-Type': 'multipart/form-data' },
			timeout: FILE_TIMEOUT,
		});
		return data;
	},
	remove: async (id: number) => {
		await apiClient.delete(`/user-document/${id}/`);
	},
	/** The endpoint behind `download_url`, asked through the app's own API address. */
	download: async (id: number) => {
		const { data } = await apiClient.get<Blob>(`/user-document/${id}/download/`, {
			responseType: 'blob',
			timeout: FILE_TIMEOUT,
		});
		return data;
	},
};
