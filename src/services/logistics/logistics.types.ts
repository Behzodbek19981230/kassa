import type { ListParams, PaginatedResponse } from '@/services/api/types';

/**
 * Types of `/logistics/*`. Amounts arrive as decimal strings. Every money field is optional because the backend leaves
 * it out completely (not null) for roles that may not see prices: everyone except Super Admin.
 */
export interface MoneyPair {
	yuan: string;
	dollar: string;
}

export type CargoState = 'road' | 'stock' | 'to_uz' | 'partial' | 'waiting' | 'done';
/** `review`: counted, waiting for Super Admin to confirm; our stock and costs are untouched until then. */
export type TripState = 'road' | 'review' | 'waiting' | 'done';
export type ShortagePayer = 'consignor' | 'transport';
export type ExpenseKind = 'transport' | 'customs' | 'extra' | 'other';
export type ResolveReason = 'found' | 'undersent' | 'lost' | 'oversent' | 'miscount';
export type EntryBasis = 'count' | 'found' | 'surplus' | 'expense';
export type DebtPartyType = 'consignor' | 'transport' | 'customs';

// ---------- Products ----------

export interface LogisticsProduct {
	id: number;
	consignor: number;
	consignor_name: string;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	/** The size in the product's name ("12.00", "28 sm"); empty on products saved before it was added. */
	size?: string;
	/** Kind of packaging (`/brand-size-type/`); null on products saved before it was added. */
	type?: number | null;
	type_name?: string | null;
	/** How many pieces are in one box. Only information: quantities and prices are not multiplied by it. */
	type_count?: number | null;
	/** Metres, up to 4 decimals. */
	width: string;
	length: string;
	height: string;
	weight_kg: string;
	volume_m3: string;
	/** Our own product card this code is linked to. */
	warehouse: number | null;
	warehouse_name: string | null;
	/** Used in a cargo: code and consignor are locked and it can't be deleted. */
	is_used: boolean;
	/** Accounting has started: the linked product is locked. */
	is_accounted: boolean;
}

export interface LogisticsProductPayload {
	consignor: number;
	code: string;
	size: string;
	type: number | null;
	type_count: number | null;
	width: string;
	length: string;
	height: string;
	weight_kg: string;
	warehouse: number | null;
}

export interface LogisticsProductListParams extends ListParams {
	consignor?: number;
	warehouse?: number;
	linked?: boolean;
}

// ---------- Shared by cargos and trips ----------

interface DocumentTotals {
	/** Dollars per 1 yuan, copied when the document was saved. */
	rate?: string;
	goods_yuan?: string;
	goods_dollar?: string;
	expense_yuan?: string;
	expense_dollar?: string;
	total_yuan?: string;
	total_dollar?: string;
}

interface DocumentBase extends DocumentTotals {
	id: number;
	number: string;
	date: string;
	state_display: string;
	logistics_company: number | null;
	logistics_company_name: string | null;
	/** null: the cargo goes straight to Uzbekistan. */
	logistics_warehouse: number | null;
	logistics_warehouse_name: string | null;
	transport_company: number | null;
	transport_company_name: string | null;
	truck_number: string;
	quantity: number;
	/** null until counted. */
	counted_quantity: number | null;
	counted_at: string | null;
	note: string;
}

export interface DocumentExpense {
	id: number;
	kind: ExpenseKind;
	kind_display: string;
	/** Not in the guide (only the name is); the edit form falls back to looking the company up by name. */
	logistics_company?: number | null;
	logistics_company_name: string | null;
	percent?: string | null;
	amount_yuan?: string;
	amount_dollar?: string;
	/** Added later with "+ Xarajat", so it is not one of the form's own fields. */
	is_added: boolean;
	note: string;
	/** Customs counted from the price of 1 kg of each product: the prices are edited, not the sum. */
	per_kg?: boolean;
}

export interface UnitCosts {
	/** On a trip this includes the expenses of the first leg. */
	goods: MoneyPair;
	transport: MoneyPair;
	customs: MoneyPair;
	extra: MoneyPair;
	other: MoneyPair;
}

interface DocumentItemMoney {
	unit_costs?: UnitCosts | null;
	/** null when the quantity is 0. */
	unit_total?: MoneyPair | null;
	total_sum?: MoneyPair | null;
}

// ---------- Cargos (factory -> logistics warehouse) ----------

export interface CargoListItem extends DocumentBase {
	state: CargoState;
	country: number;
	country_name: string;
	consignor: number;
	consignor_name: string;
	/** Trip opened together with a cargo that goes straight to Uzbekistan. */
	trip: number | null;
	/** State of that trip; null for the other cargos. */
	trip_state: TripState | null;
	shortage_quantity: number | null;
	shortage_yuan?: string;
	shortage_dollar?: string;
	shortage_payer?: ShortagePayer;
}

export interface CargoItem extends DocumentItemMoney {
	id: number;
	product: number;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	volume_m3: string;
	warehouse: number | null;
	warehouse_name: string | null;
	quantity: number;
	counted_quantity: number | null;
	shortage_quantity: number;
	surplus_quantity: number;
	stock_quantity: number;
	sent_quantity: number;
	road_quantity: number;
	waiting_quantity: number;
	entered_quantity: number;
	lost_quantity: number;
	price_yuan?: string;
	price_dollar?: string;
	shortage_sum?: MoneyPair | null;
}

export interface CargoDetail extends CargoListItem {
	type_sklad?: number | null;
	type_sklad_name?: string | null;
	driver_phone?: string | null;
	/** A first count found a difference, so the next one must be sent with `recount`. */
	recount_required: boolean;
	items: CargoItem[];
	expenses?: DocumentExpense[];
}

export interface CargoListParams extends ListParams {
	state?: CargoState;
	logistics_company?: number;
	logistics_warehouse?: number;
	transport_company?: number;
	consignor?: number;
	country?: number;
	date_from?: string;
	date_to?: string;
}

export interface CargoItemPayload {
	product: number;
	/** Boxes. */
	quantity: number;
	/** Price of one box. Only the currency the user typed is sent; the backend converts the other one. */
	price_yuan?: string;
	price_dollar?: string;
}

/**
 * Expenses are typed when the cargo is counted. None of their old fields may be sent here, not even as null: without
 * them a PUT keeps the expenses an old document already has.
 */
export interface CargoPayload {
	request_key?: string;
	date: string;
	country: number;
	consignor: number;
	logistics_warehouse: number | null;
	type_sklad?: number;
	driver_phone?: string;
	truck_number: string;
	note: string;
	transport_company: number;
	items: CargoItemPayload[];
}

export interface CargoCalculatePayload {
	/** Set while editing: the totals then use the document's own rate. */
	cargo?: number;
	consignor: number;
	items: CargoItemPayload[];
}

export interface CalculateItem {
	quantity: number;
	goods_sum: MoneyPair;
	total_sum: MoneyPair;
	unit_total: MoneyPair | null;
}

export interface CalculateResponse<Item extends CalculateItem = CalculateItem> {
	rate: string;
	quantity: number;
	volume_m3: string;
	weight_kg: string;
	goods_sum: MoneyPair;
	transport_sum: MoneyPair;
	customs_sum: MoneyPair;
	extra_sum: MoneyPair;
	other_sum: MoneyPair;
	total_sum: MoneyPair;
	unit_total: MoneyPair | null;
	items: Item[];
}

export type CargoCalculateResponse = CalculateResponse<CalculateItem & { product: number }>;
export type TripCalculateResponse = CalculateResponse<CalculateItem & { cargo_item: number }>;

export interface ExpensePayload {
	kind: Exclude<ExpenseKind, 'extra'>;
	logistics_company?: number;
	amount_yuan?: string;
	amount_dollar?: string;
	note: string;
	request_key: string;
}

/** PATCH: only the changed fields. The "extra" row takes `percent` and `note` only. */
export interface ExpenseUpdatePayload {
	kind?: Exclude<ExpenseKind, 'extra'>;
	logistics_company?: number | null;
	amount_yuan?: string;
	amount_dollar?: string;
	percent?: string;
	note?: string;
	/** A `per_kg` customs row: only the changed prices. */
	items?: { id: number; customs_kg_dollar: string }[];
}

// ---------- Counting ----------

export interface CountExpensePayload {
	kind: Exclude<ExpenseKind, 'extra'>;
	/** Required for transport and customs. An "other" expense without it is internal: nobody is owed. */
	logistics_company?: number;
	/** Required for "other": the name of the expense. */
	note?: string;
	amount_yuan?: string;
	amount_dollar?: string;
}

export interface CountItemPayload {
	id: number;
	counted: number;
	/** Trips only, Super Admin only. */
	customs_kg_dollar?: string;
}

/** Sent by Super Admin only; anyone else gets a 403 for them. */
interface CountExpenseFields {
	/** The whole list: it replaces the saved one. */
	expenses?: CountExpensePayload[];
	/** Trips only. */
	extra_percent?: string;
	/** Must be true when `expenses` has no transport. */
	no_transport?: boolean;
	/** Trips only: who the customs is owed to; left out, the saved one stays. */
	customs_company?: number;
}

export interface CountPreviewPayload extends CountExpenseFields {
	/** `id` is the row of the cargo / trip. Every row must be sent. */
	items: CountItemPayload[];
}

export interface CountPayload extends CountPreviewPayload {
	recount?: boolean;
	shortage_payer?: ShortagePayer;
}

export interface ConfirmTripPayload {
	/** The saved counts as shown; refused if they were recounted meanwhile. */
	items: CountPreviewPayload['items'];
	shortage_payer?: ShortagePayer;
	customs_company?: number;
}

export type CountResponse<Document> =
	| { status: 'accepted'; document: Document }
	/** Nothing was saved: the listed rows have to be counted again. */
	| { status: 'recount'; message: string; items: number[]; swapped: boolean };

export interface CountPreviewProduct {
	warehouse: number;
	warehouse_name: string;
	old_quantity: number;
	old_cost_dollar: string | null;
	quantity: number;
	unit_price: MoneyPair | null;
	amount_sum: MoneyPair;
	new_quantity: number;
	new_cost_dollar: string | null;
	new_total_dollar: string;
}

// ---------- Trips (logistics warehouse -> Uzbekistan) ----------

export interface TripListItem extends DocumentBase {
	state: TripState;
	/** Set when the goods came straight from the factory; such a trip is edited through its cargo. */
	cargo: number | null;
	type_sklad: number;
	type_sklad_name: string;
	driver_phone: string;
	/** Counted minus sent; null until counted. */
	difference: number | null;
	shortage_payer?: ShortagePayer;
	/** When it was counted; `counted_at` is when the count was confirmed. These four are null on older trips. */
	review_at: string | null;
	counted_by_name: string | null;
	confirmed_by_name: string | null;
}

export interface TripResolution {
	id: number;
	reason_display: string;
	quantity: number;
	created_by_name: string;
	created_time: string;
	note: string;
}

export interface TripItem extends DocumentItemMoney {
	id: number;
	cargo_item: number;
	product: number;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	/** Of one piece. */
	weight_kg?: string;
	unit_volume_m3?: string;
	/** Customs of 1 kg, dollars; null until it is written. */
	customs_kg_dollar?: string | null;
	warehouse: number | null;
	warehouse_name: string | null;
	quantity: number;
	counted_quantity: number | null;
	difference: number | null;
	entered_quantity: number;
	waiting_quantity: number;
	surplus_quantity: number;
	/** null: no limit (the goods came straight from the factory). */
	max_counted: number | null;
	resolutions: TripResolution[];
}

export interface TripDetail extends TripListItem {
	recount_required: boolean;
	items: TripItem[];
	expenses?: DocumentExpense[];
}

export interface TripListParams extends ListParams {
	state?: TripState;
	logistics_company?: number;
	logistics_warehouse?: number;
	transport_company?: number;
	type_sklad?: number;
	date_from?: string;
	date_to?: string;
}

export interface TripItemPayload {
	/** `id` of a `/logistics/stock/` row. */
	cargo_item: number;
	quantity: number;
}

/** Like a cargo's, a trip's expenses are typed when it is counted. */
export interface TripPayload {
	request_key?: string;
	date: string;
	logistics_warehouse: number;
	type_sklad: number;
	truck_number: string;
	driver_phone: string;
	note: string;
	transport_company: number;
	items: TripItemPayload[];
}

export interface TripCalculatePayload {
	/** Set while editing; otherwise the trip's own goods count as missing from the stock. */
	trip?: number;
	logistics_warehouse: number;
	items: TripItemPayload[];
}

// ---------- Stock ----------

export interface LogisticsStockItem {
	id: number;
	cargo: number;
	cargo_number: string;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	width: string;
	length: string;
	height: string;
	weight_kg: string;
	logistics_warehouse: number;
	logistics_warehouse_name: string;
	warehouse: number | null;
	warehouse_name: string | null;
	stock_quantity: number;
	unit_price?: MoneyPair | null;
	total_sum?: MoneyPair | null;
}

export interface LogisticsStockResponse extends PaginatedResponse<LogisticsStockItem> {
	/** Over every page, not just the loaded one. */
	total?: { quantity: number; total_sum?: MoneyPair };
}

export interface LogisticsStockListParams extends ListParams {
	logistics_company?: number;
	logistics_warehouse?: number;
}

// ---------- Shortages and entries ----------

export interface LogisticsShortage {
	id: number;
	trip: number;
	trip_number: string;
	trip_date: string;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	warehouse: number | null;
	warehouse_name: string | null;
	type_sklad_name: string;
	quantity: number;
	counted_quantity: number;
	kind: 'shortage' | 'surplus';
	open_quantity: number;
	waiting_sum?: MoneyPair | null;
	/** The reasons that fit this row's `kind`. */
	reasons: { value: ResolveReason; label: string }[];
}

export interface ShortageListParams extends ListParams {
	trip?: number;
}

export interface ResolveShortagePayload {
	reason: ResolveReason;
	quantity: number;
	note: string;
	request_key: string;
}

export interface LogisticsEntry {
	id: number;
	date: string;
	trip: number;
	trip_number: string;
	code: string;
	/** The code with its type and size; the screens show this instead of `code`. */
	code_label?: string;
	warehouse: number;
	warehouse_name: string;
	type_sklad: number;
	type_sklad_name: string;
	basis: EntryBasis;
	basis_display: string;
	/** 0 for a later expense, which only changes the cost. */
	quantity: number;
	amount_yuan?: string;
	amount_dollar?: string;
	unit_price?: MoneyPair | null;
	old_quantity?: number;
	old_cost_dollar?: string | null;
	new_cost_dollar?: string | null;
}

export interface EntryListParams extends ListParams {
	warehouse?: number;
	type_sklad?: number;
	trip?: number;
	basis?: EntryBasis;
	date_from?: string;
	date_to?: string;
}

// ---------- "Logistika tuzatishi" ----------

/** Expense differences that fell on goods already sold or lost. Positive: a loss; negative: money back. */
export interface LogisticsAdjustment {
	id: number;
	date: string;
	cargo: number | null;
	trip: number | null;
	document: string;
	amount_yuan: string;
	amount_dollar: string;
	created_time: string;
	created_by_name: string;
}

export interface LogisticsAdjustmentResponse extends PaginatedResponse<LogisticsAdjustment> {
	/** Over every page. */
	total?: { amount_sum: MoneyPair };
}

export interface AdjustmentListParams extends ListParams {
	cargo?: number;
	trip?: number;
	date_from?: string;
	date_to?: string;
}

// ---------- "Qanday chiqdi?" ----------

export interface CostBreakdown {
	goods_sum: MoneyPair;
	transport_sum: MoneyPair;
	customs_sum: MoneyPair;
	extra_sum: MoneyPair;
	other_sum: MoneyPair;
	total_sum: MoneyPair;
	quantity: number;
	unit_total: MoneyPair | null;
}

export interface CostFactoryStep extends CostBreakdown {
	cargo_number: string;
	code?: string;
	code_label?: string;
	extra_percent: string | null;
}

export interface CostLogisticsStep {
	logistics_warehouse_name?: string;
	cargo_number?: string;
	old_quantity: number;
	old_unit: MoneyPair | null;
	old_sum: MoneyPair;
	quantity: number;
	unit_price: MoneyPair | null;
	amount_sum: MoneyPair;
	new_quantity: number;
	new_unit: MoneyPair | null;
	new_sum: MoneyPair;
}

export interface CostTripStep extends CostBreakdown {
	trip_number?: string;
	counted: boolean;
}

export interface CostHomeStep {
	trip_number?: string;
	date?: string;
	old_quantity: number;
	old_cost_dollar: string | null;
	quantity: number;
	unit_price: MoneyPair | string | null;
	amount_dollar: string;
	new_quantity: number;
	new_cost_dollar: string | null;
}

export interface LogisticsCost {
	warehouse?: number;
	warehouse_name?: string;
	cost_dollar: string | null;
	quantity: number;
	factory: CostFactoryStep[];
	logistics: CostLogisticsStep | null;
	trip: CostTripStep | null;
	home: CostHomeStep | null;
}

// ---------- Debts ----------

export interface LogisticsDebtAccount {
	id: number;
	party_type: string;
	party: number;
	party_name: string;
	types: DebtPartyType[];
	charged_sum: MoneyPair;
	deducted_sum: MoneyPair;
	paid_sum: MoneyPair;
	balance_sum: MoneyPair;
	can_pay: boolean;
	/** The balance is negative: they owe us. */
	owes_us: boolean;
}

/** Over every account of the tab, whatever its other filters are. */
export interface LogisticsDebtSummary {
	debt_sum: MoneyPair;
	debt_count: number;
	credit_sum: MoneyPair;
	credit_count: number;
	paid_sum: MoneyPair;
}

export interface LogisticsDebtResponse {
	pagination?: PaginatedResponse<unknown>['pagination'];
	results: LogisticsDebtAccount[];
	/** Today's rate, dollars per 1 yuan. */
	rate: string;
	total: Pick<LogisticsDebtAccount, 'charged_sum' | 'deducted_sum' | 'paid_sum' | 'balance_sum'>;
	summary?: LogisticsDebtSummary;
}

/** `consignor`: factories; `logistics_company`: every logistics, transport and customs company. */
export type DebtPartyGroup = 'consignor' | 'logistics_company';
export type DebtBalance = 'debt' | 'credit' | 'closed';
/** The kassa a payment came from: 1 Do'kon, 2 Sklad, 3 Dastavka. */
export type PaymentKassaType = 1 | 2 | 3;

export interface LogisticsDebtListParams extends ListParams {
	type?: DebtPartyGroup | DebtPartyType;
	balance?: DebtBalance;
}

export interface LogisticsPayment {
	id: number;
	account: number;
	party_type: DebtPartyGroup;
	party_name: string;
	date: string;
	amount_yuan: string;
	amount_dollar: string;
	rate: string;
	/** `null`: not paid from a kassa. */
	kassa_type: PaymentKassaType | null;
	kassa_type_display: string | null;
	note: string;
	created_by_name: string;
}

export interface LogisticsPaymentResponse extends PaginatedResponse<LogisticsPayment> {
	/** Every payment matching the filters, not just this page. */
	total_sum?: MoneyPair;
}

export interface LogisticsPaymentPayload {
	account: number;
	amount_yuan?: string;
	amount_dollar?: string;
	date: string;
	/** Dollars per 1 yuan. */
	rate: string;
	/** The payment's dollars leave this kassa's cash; `null`: not from a kassa. */
	kassa_type: PaymentKassaType | null;
	note: string;
	request_key: string;
}

export interface LogisticsPaymentListParams extends ListParams {
	type?: DebtPartyGroup;
	account?: number;
	kassa_type?: PaymentKassaType;
	date_from?: string;
	date_to?: string;
}
