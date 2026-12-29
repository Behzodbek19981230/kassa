import type { ListParams, PaginatedResponse } from '@/services/api/types';

/** Money is in dollars at cost price. A shortage is negative, a surplus positive. */
export interface StockCheckTotals {
	total_items: number;
	counted_items: number;
	lost_count: number;
	lost_sum: number;
	extra_count: number;
	extra_sum: number;
	/** Differences explained by a mistake in the platform. */
	error_count: number;
	error_sum: number;
	diff_sum: number;
}

export type StockCheckStatus = 'open' | 'closed';

export interface StockCheck extends StockCheckTotals {
	id: number;
	number: number;
	date: string;
	type_sklad: number;
	type_sklad_name: string;
	status: StockCheckStatus;
	status_display: string;
	note: string;
	created_by: number;
	created_by_name: string;
	created_time: string;
	closed_at: string | null;
	closed_by_name: string | null;
	can_delete: boolean;
	total_models: number;
	finished_models: number;
}

export interface StockCheckFilters {
	type_sklad?: number;
	status?: StockCheckStatus;
	date_from?: string;
	date_to?: string;
}

export interface StockCheckPayload {
	type_sklad: number;
	note: string;
}

// ---------- Who answers for a shortage ----------

/** What one person (or the firm) answers for. Counts and amounts are positive. */
export interface ShareTotal {
	/** null: the firm's loss. */
	user: number | null;
	name: string;
	role: string;
	is_firm: boolean;
	count: number;
	amount: number;
	/** Taken from this month's salary and from the later ones; null for the firm. */
	this_month: number | null;
	later: number | null;
	months: { year: number; month: number; amount: number }[];
	/** Set when the penalty was deleted later: the firm bears the loss then. */
	cancelled: unknown;
}

export interface ItemShare {
	user: number | null;
	count: number;
	name: string;
}

// ---------- Models ----------

export type CheckModelState = 'new' | 'counting' | 'finished';

export interface CheckModel extends StockCheckTotals {
	/** Model id; 0: goods without a model ("Modelsiz"). */
	brand: number;
	name: string;
	state: CheckModelState;
	state_display: string;
	stock: number;
	/** When the model was counted last time. */
	previous_at: string | null;
	finished_at: string | null;
	finished_by: string | null;
}

export interface CheckModelFilters {
	search?: string;
	state?: CheckModelState;
	/** Also the models with no stock. */
	empty?: true;
}

export interface CheckModelListResponse extends PaginatedResponse<CheckModel> {
	summary: StockCheckTotals & { total_models: number; finished_models: number };
	/** Of the finished models. */
	shares: ShareTotal[];
}

// ---------- Counting ----------

export type CheckReason = 'lost' | 'broken' | 'error' | 'extra';
export type CheckItemTab = 'uncounted' | 'diff';

export interface CheckItem {
	sklad_product: number;
	name: string;
	size: string;
	type_name: string;
	/** In the database. */
	base: number;
	/** Not in the database, but still standing in the sklad (carts, orders, transfers). */
	band: number;
	/** base + band. */
	must: number;
	counted: number | null;
	diff: number | null;
	price: number;
	diff_sum: number | null;
	reason: CheckReason | '';
	reason_display: string;
	shares: ItemShare[];
	note: string;
	/** Why the item has to be counted again; its count is cleared then. */
	recount: string;
	counted_at: string | null;
	/** The database stock before and after the model was finished. */
	base_before: number | null;
	base_after: number | null;
}

export interface CheckItemFilters {
	tab?: CheckItemTab;
	search?: string;
	/** Name of the type, one of `types`. */
	type?: string;
}

export interface CheckItemListResponse extends PaginatedResponse<CheckItem> {
	model: CheckModel;
	tabs: { all: number; uncounted: number; diff: number };
	types: string[];
}

/**
 * Only the fields that changed. `counted` makes the backend take the current stock again, so it is sent only when a
 * number was entered; null clears it.
 */
export interface CheckItemPayload {
	counted?: number | null;
	reason?: CheckReason | '';
	shares?: { user: number | null; count: number }[];
	note?: string;
}

export interface CheckProduct {
	warehouse: number;
	name: string;
	size: string;
	type_name: string;
	is_active: boolean;
}

export interface CheckMovement {
	model: string;
	name: string;
	size: string;
	type_name: string;
	movement: {
		title: string;
		date: string | null;
		start: number;
		rows: { kind: string; title: string; count: number }[];
		base: number;
	};
	must: {
		counted_at: string | null;
		base: number;
		documents: {
			key: string;
			title: string;
			owner: string;
			date: string | null;
			state: string;
			count: number;
			here: boolean;
		}[];
		total: number;
	};
}

// ---------- Finishing a model ----------

export interface CheckProblem {
	sklad_product: number | null;
	product: string;
	code: 'empty' | 'recount' | 'reason' | 'shares' | 'negative' | 'employee';
	message: string;
}

/** What finishing the model does, or did. */
export interface CheckModelResult {
	brand: number;
	name: string;
	state: CheckModelState;
	changed_items: number;
	uncounted_items: number;
	diff_count: number;
	diff_sum: number;
	shares: ShareTotal[];
	/** The model can't be finished until these are solved. */
	errors: CheckProblem[];
	/** This was the last model, so the whole check is closed. */
	check_closed: boolean;
}

// ---------- Employees ----------

export interface CheckEmployee {
	id: number;
	name: string;
	phone: string;
	role: number;
	role_name: string;
	/** False without a salary to take a penalty from. */
	can_select: boolean;
}

export interface CheckEmployeeResponse extends PaginatedResponse<CheckEmployee> {
	/** The last five picked. */
	recent: CheckEmployee[];
	roles: { id: number; name: string }[];
}

export interface CheckEmployeeParams extends ListParams {
	role?: number;
}

// ---------- Documents ----------

export type DocumentDirection = 'out' | 'in';

export interface CheckDocument {
	kind: string;
	document: number;
	key: string;
	quantity: number;
	/** Whether its goods stand in the sklad now. */
	here: boolean;
	default: boolean;
	title: string;
	number: string;
	owner: string;
	date: string;
	state: string;
	direction: DocumentDirection;
}

export interface CheckDocumentParams extends ListParams {
	direction?: DocumentDirection;
	/** Model id. */
	model?: number;
}

export interface CheckDocumentListResponse extends PaginatedResponse<CheckDocument> {
	summary: { incoming_unmarked: number };
}

/** One of the two: chosen documents, or every one of a kind dated before a day. */
export type CheckDocumentPayload =
	| { items: { key: string; here: boolean }[] }
	| { bulk: { kind: string; before: string; here: boolean } };

// ---------- Deleted penalties ----------

export interface CancelledPenalty {
	user_name: string;
	number: number;
	model: string;
	count: number;
	amount: number;
	cancelled_at: string;
	cancelled_by: string | null;
	months: { year: number; month: number; amount: number }[];
}
