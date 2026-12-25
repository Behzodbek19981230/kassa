import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { brokenClaimService } from '@/services/broken-claim/broken-claim.service';
import type {
	BrokenClaimActionPayload,
	BrokenClaimImage,
	BrokenClaimLastReply,
	BrokenClaimListParams,
} from '@/services/broken-claim/broken-claim.types';

const brokenClaimKeys = {
	all: ['broken-claims'] as const,
	list: (params: BrokenClaimListParams) => ['broken-claims', 'list', params] as const,
	newCount: ['broken-claims', 'new-count'] as const,
	detail: (id?: number) => ['broken-claims', 'detail', id] as const,
};

const POLL_MS = 3000;

/** The bot sends, deletes and downloads in the background: such claims are followed until it is done. */
const isWaiting = (images: BrokenClaimImage[], replies: (BrokenClaimLastReply | null)[]) =>
	images.some((image) => image.state === 'loading') ||
	replies.some((reply) => reply?.state === 'queued' || reply?.state === 'deleting');

export function useBrokenClaimListQuery(params: BrokenClaimListParams) {
	return useQuery({
		queryKey: brokenClaimKeys.list(params),
		queryFn: () => brokenClaimService.list(params),
		placeholderData: (prev) => prev,
		refetchInterval: (query) =>
			query.state.data?.results.some((claim) => isWaiting(claim.images, [claim.last_reply])) ? POLL_MS : false,
	});
}

/** New claims, for the badge on the tab. Clients send them at any time, so it is refreshed on its own. */
export function useBrokenClaimNewCountQuery(enabled: boolean) {
	return useQuery({
		queryKey: brokenClaimKeys.newCount,
		queryFn: brokenClaimService.newCount,
		enabled,
		refetchInterval: 60_000,
	});
}

export function useBrokenClaimQuery(id?: number) {
	return useQuery({
		queryKey: brokenClaimKeys.detail(id),
		queryFn: () => brokenClaimService.get(id!),
		enabled: id !== undefined,
		refetchInterval: (query) => {
			const claim = query.state.data;
			return claim && isWaiting(claim.images, claim.replies) ? POLL_MS : false;
		},
	});
}

export function useBrokenClaimActionMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: BrokenClaimActionPayload) => brokenClaimService.act(payload),
		onSuccess: (claim) => queryClient.setQueryData(brokenClaimKeys.detail(claim.id), claim),
		// After an error too: usually someone else has already changed the claim's status.
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: brokenClaimKeys.all });
		},
	});
}
