import type { ListParams } from '@/services/api/types';
import type {
	WarehouseBrandDetail,
	WarehouseProductCategoryDetail,
	WarehouseSkladTypeDetail,
	WarehouseTypeDetail,
} from '@/services/warehouse/warehouse.types';

export type TransferMode = 'same' | 'spread';

export type WarehouseTransferStatus = 'completed' | 'reversed' | 'reverse' | 'draft';

// Stock moves between two stock rows (SkladProduct): the product in the source sklad and in the target sklad.
// Sides are named by product card (warehouse) id; the backend finds the stock rows in each sklad.
export interface ValidateTransferItemPayload {
	from_type_sklad_id: number;
	to_type_sklad_id: number;
	source_warehouse_id: number;
	target_warehouse_id: number;
	mode: TransferMode;
	source_quantity: number;
	target_quantity: number;
}

export interface ValidateTransferItemResponse {
	success: boolean;
	message: string;
	source_available: number;
	source_sklad_product_id?: number;
	target_sklad_product_id?: number;
}

export interface WarehouseTransferItemPayload {
	source_warehouse_id: number;
	target_warehouse_id: number;
	mode: TransferMode;
	source_quantity: number;
	target_quantity: number;
}

export interface WarehouseTransferCreatePayload {
	from_type_sklad_id: number;
	to_type_sklad_id: number;
	items: WarehouseTransferItemPayload[];
	note?: string;
}

// Editing a sent transfer. `items`, when sent, is always the full list: a missing item is removed and its stock returned.
export type WarehouseTransferUpdatePayload = WarehouseTransferCreatePayload;

export interface WarehouseTransferUserDetail {
	id: number;
	username: string;
	first_name: string;
	last_name: string;
}

export interface WarehouseTransfer {
	id: number;
	created_time: string;
	from_type_sklad: number;
	from_type_sklad_detail?: WarehouseSkladTypeDetail | null;
	to_type_sklad: number;
	to_type_sklad_detail?: WarehouseSkladTypeDetail | null;
	items_count: number;
	created_by?: number | null;
	created_by_detail?: WarehouseTransferUserDetail | null;
	status: WarehouseTransferStatus;
	note?: string | null;
	is_confirmed?: boolean;
	confirmed_by?: number | null;
	confirmed_by_detail?: WarehouseTransferUserDetail | null;
	confirmed_at?: string | null;
	confirmation_note?: string | null;
	/** The current user may edit and delete this transfer (decided by the backend). */
	can_edit?: boolean;
	/** The current user may confirm this transfer (decided by the backend). */
	can_confirm?: boolean;
}

export interface WarehouseTransferConfirmationPayload {
	is_confirmed: boolean;
	confirmation_note?: string;
}

export interface WarehouseTransferWarehouseDetail {
	id: number;
	brand: number;
	brand_detail?: WarehouseBrandDetail | null;
	product_category: number;
	product_category_detail?: WarehouseProductCategoryDetail | null;
	size: number;
	type: number;
	type_detail?: WarehouseTypeDetail | null;
	type_sklad: number;
	type_sklad_detail?: WarehouseSkladTypeDetail | null;
	/** Current stock in this side's sklad (the transfer's own quantity is already subtracted from the source). */
	count?: number;
}

export interface WarehouseTransferSnapshot {
	warehouse_id: number;
	company_id: number;
	brand_id: number;
	brand_name: string;
	product_category_id: number;
	product_category_name: string;
	size: number;
	type_id: number;
	type_name: string;
	type_sklad_id: number;
	type_sklad_name: string;
	count_before: number;
	count_after: number;
}

export interface WarehouseTransferItemDetail {
	id: number;
	source_warehouse: number;
	source_warehouse_detail?: WarehouseTransferWarehouseDetail | null;
	target_warehouse: number;
	target_warehouse_detail?: WarehouseTransferWarehouseDetail | null;
	mode: TransferMode;
	source_quantity: number;
	target_quantity: number;
	source_snapshot: WarehouseTransferSnapshot;
	target_snapshot: WarehouseTransferSnapshot;
}

export interface WarehouseTransferDetail extends WarehouseTransfer {
	items: WarehouseTransferItemDetail[];
}

export interface WarehouseTransferListParams extends ListParams {
	from_type_sklad?: number;
	to_type_sklad?: number;
	status?: WarehouseTransferStatus;
	date_from?: string;
	date_to?: string;
	is_confirmed?: boolean;
}

export interface WarehouseTransferDispatchRef {
	id: number;
	name: string;
}

export interface WarehouseTransferDispatchItem {
	type_sklad: WarehouseTransferDispatchRef;
	brand: WarehouseTransferDispatchRef;
	product_category: WarehouseTransferDispatchRef;
	transfer_quantity: number;
	type: WarehouseTransferDispatchRef;
	quantity_label: string;
}

export interface WarehouseTransferDispatchList {
	id: number;
	from_type_sklad: WarehouseTransferDispatchRef;
	to_type_sklad: WarehouseTransferDispatchRef;
	status: WarehouseTransferStatus;
	is_confirmed?: boolean;
	items_count: number;
	items: WarehouseTransferDispatchItem[];
}
