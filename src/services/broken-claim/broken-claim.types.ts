import type { PaginatedResponse } from '@/services/api/types';

export type BrokenClaimStatus = 'new' | 'accepted' | 'ready' | 'taken' | 'rejected';

export type BrokenClaimReplyState = 'queued' | 'sent' | 'failed' | 'deleting' | 'deleted' | 'cancelled';

export interface BrokenClaimImage {
	id: number;
	/** `loading`: still being fetched from Telegram (`thumb` is null meanwhile); `failed`: it could not be fetched. */
	state: 'ready' | 'loading' | 'failed';
	thumb: string | null;
	image: string | null;
}

/** A message sent to the client's bot chat about the claim. */
export interface BrokenClaimLastReply {
	id: number;
	kind: 'accepted' | 'rejected' | 'ready';
	kind_display: string;
	state: BrokenClaimReplyState;
	state_display: string;
	/** Why it failed. */
	note: string;
	created_time: string;
	sent_at: string | null;
	can_send: boolean;
	can_delete: boolean;
}

export interface BrokenClaimReply extends BrokenClaimLastReply {
	text: string;
	images: BrokenClaimImage[];
	created_by_name: string;
}

interface BrokenClaimBase {
	id: number;
	/** The six-digit number the client knows the claim by. */
	number: number;
	date: string;
	created_time: string;
	client: number;
	client_name: string;
	client_phone: string;
	text: string;
	images: BrokenClaimImage[];
	status: BrokenClaimStatus;
	status_display: string;
	last_reply: BrokenClaimLastReply | null;
	can_accept: boolean;
	can_reject: boolean;
	can_ready: boolean;
	can_take: boolean;
	can_reopen: boolean;
}

export interface BrokenClaim extends BrokenClaimBase {
	/** № within the day. */
	order_number: number;
}

export interface BrokenClaimHistoryEntry {
	status: BrokenClaimStatus;
	status_display: string;
	time: string;
	user_name: string;
}

/** Texts the accept and ready forms open with. */
export type BrokenClaimDefaultTexts = Partial<Record<'accepted' | 'ready', string>>;

export interface BrokenClaimDetail extends BrokenClaimBase {
	/** Oldest first; a status repeats when the claim was reopened. */
	history: BrokenClaimHistoryEntry[];
	/** Newest first. */
	replies: BrokenClaimReply[];
	default_texts: BrokenClaimDefaultTexts;
}

export interface BrokenClaimListParams {
	page?: number;
	limit?: number;
	/** The claim number or its beginning. */
	number?: string;
	/** Name or phone. */
	client?: string;
	status?: BrokenClaimStatus;
	date_from?: string;
	date_to?: string;
}

export interface BrokenClaimListResponse extends PaginatedResponse<BrokenClaim> {
	statuses: { value: BrokenClaimStatus; label: string }[];
	new_count: number;
	default_texts: BrokenClaimDefaultTexts;
}

/** Actions that send the client a message. */
export type BrokenClaimReplyAction = 'accept' | 'reject' | 'ready';

export type BrokenClaimActionPayload =
	| { action: BrokenClaimReplyAction; id: number; text: string; images: File[] }
	| { action: 'taken' | 'reopen'; id: number }
	| { action: 'send' | 'delete'; replyId: number };
