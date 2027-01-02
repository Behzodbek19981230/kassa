/** Brand, category, size and product are never deleted: `DELETE` moves them to the archive (Super Admin only). */
export type ArchiveResource = 'brand' | 'product-category' | 'brand-size' | 'warehouse';

/** `true`: only the archive; `all`: active and archived, for filters of old documents. Left out: active only. */
export type ArchivedFilter = boolean | 'all';

/** Read-only fields of an archived record. */
export interface ArchiveFields {
	archived_at?: string | null;
	/** Comes only with `?archived=true`. */
	archived_by_detail?: { id: number; username: string; first_name?: string; last_name?: string } | null;
	/** "Brand «Elegant»" when it went with its parent; empty when archived on its own. */
	archive_source?: string | null;
}

export interface ArchiveBlockerItem {
	warehouse_id?: number;
	name?: string;
	sklad?: string;
	client?: string;
	consignor?: string;
	transfer?: string | number;
	from_sklad?: string;
	to_sklad?: string;
	cargo?: string | number;
	code?: string;
	/** Type and size of a `logistics` blocker's product. */
	code_type?: string | null;
	code_size?: string | null;
	logistics_warehouse?: string;
	stock_check?: string | number;
	size?: string;
	count?: number;
}

export interface ArchiveBlocker {
	type: string;
	message: string;
	/** Number of rows; `items` holds 50 of them at most. */
	total?: number;
	items?: ArchiveBlockerItem[];
}

export interface ArchivePreview {
	can_archive: boolean;
	message: string;
	blockers: ArchiveBlocker[];
}

export interface ArchiveResult {
	success: boolean;
	message: string;
}

/** `kind` of the `exists_in_archive` error, as sent by the backend. */
export const ARCHIVE_KINDS: Record<string, ArchiveResource> = {
	brand: 'brand',
	productcategory: 'product-category',
	brandsize: 'brand-size',
	warehouse: 'warehouse',
};

export interface ArchivedRef {
	kind: string;
	id: number;
	name: string;
}
