import { apiClient } from '@/services/api/client';
import type {
	BrokenClaimActionPayload,
	BrokenClaimDetail,
	BrokenClaimListParams,
	BrokenClaimListResponse,
} from '@/services/broken-claim/broken-claim.types';

/** Up to ten 10 MB pictures don't fit in the client's usual timeout. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

export const brokenClaimService = {
	list: async (params?: BrokenClaimListParams) => {
		const { data } = await apiClient.get<BrokenClaimListResponse>('/broken-claims/', { params });
		return data;
	},
	newCount: async () => {
		const { data } = await apiClient.get<{ new_count: number }>('/broken-claims/new-count/');
		return data.new_count;
	},
	get: async (id: number) => {
		const { data } = await apiClient.get<BrokenClaimDetail>(`/broken-claims/${id}/`);
		return data;
	},
	/** Every action answers with the claim's full new state. */
	act: async (payload: BrokenClaimActionPayload) => {
		if ('replyId' in payload) {
			const { data } = await apiClient.post<BrokenClaimDetail>(
				`/broken-claims/replies/${payload.replyId}/${payload.action}/`,
			);
			return data;
		}
		const url = `/broken-claims/${payload.id}/${payload.action}/`;
		if (!('text' in payload)) {
			const { data } = await apiClient.post<BrokenClaimDetail>(url);
			return data;
		}
		if (payload.images.length === 0) {
			const { data } = await apiClient.post<BrokenClaimDetail>(url, { text: payload.text });
			return data;
		}
		const body = new FormData();
		body.append('text', payload.text);
		payload.images.forEach((file) => body.append('images', file));
		const { data } = await apiClient.post<BrokenClaimDetail>(url, body, {
			headers: { 'Content-Type': 'multipart/form-data' },
			timeout: UPLOAD_TIMEOUT_MS,
		});
		return data;
	},
};
