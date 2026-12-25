import { formatNumber } from '@/lib/number';
import type { SkladProduct } from '@/services/sklad-product/sklad-product.types';
import type {
	TransferMode,
	WarehouseTransferDetail,
	WarehouseTransferItemDetail,
	WarehouseTransferItemPayload,
} from '@/services/warehouse-transfer/warehouse-transfer.types';

export interface ProductRef {
	/** Product card (warehouse) id. */
	warehouseId: number;
	/** "24 / Karobka" */
	variant: string;
}

export interface SourceProduct extends ProductRef {
	name: string;
	brandId: number;
	categoryId: number;
	/** Current stock in the source sklad; this transfer's saved quantity is already subtracted from it. */
	count: number;
}

export interface EditRow {
	key: string;
	source: SourceProduct;
	/** What is saved on the server; null for a row added on this page. */
	original: { mode: TransferMode; sourceQuantity: number; target: ProductRef; targetQuantity: number } | null;
	mode: TransferMode;
	sourceQuantity: string;
	/** The picked target product and its quantity, used in "spread" mode only. */
	spreadTargetId: number | null;
	spreadQuantity: string;
	removed: boolean;
}

/** The target sklad's stock and what the row checks need to know about the transfer. */
export interface EditContext {
	isConfirmed: boolean;
	/** The receiving sklad is still the saved one. */
	sameDestination: boolean;
	/** Stock rows of the receiving sklad; null until they are loaded. */
	targetStocks: SkladProduct[] | null;
	/** `targetStocks` holds the whole sklad, so a product missing from it really isn't there. */
	targetStocksComplete: boolean;
	/** Current stock of the saved target products, as sent with the transfer. */
	savedTargetCounts: Map<number, number>;
	typeName: (stock: SkladProduct) => string;
}

export const NO_TARGET_MESSAGE = "Bu skladda bu tovar mavjud emas";

export const variantLabel = (size: string | number | null | undefined, typeName: string) =>
	[formatNumber(size), typeName].filter(Boolean).join(' / ');

export function toEditRow(item: WarehouseTransferItemDetail): EditRow {
	const { source_snapshot: source, target_snapshot: target } = item;
	const isSpread = item.mode === 'spread';
	return {
		key: `item-${item.id}`,
		source: {
			warehouseId: item.source_warehouse,
			name: `${source.brand_name} ${source.product_category_name}`,
			variant: variantLabel(source.size, source.type_name),
			brandId: item.source_warehouse_detail?.brand ?? source.brand_id,
			categoryId: item.source_warehouse_detail?.product_category ?? source.product_category_id,
			count: Number(item.source_warehouse_detail?.count ?? source.count_after),
		},
		original: {
			mode: item.mode,
			sourceQuantity: Number(item.source_quantity),
			target: { warehouseId: item.target_warehouse, variant: variantLabel(target.size, target.type_name) },
			targetQuantity: Number(item.target_quantity),
		},
		mode: item.mode,
		sourceQuantity: String(Number(item.source_quantity)),
		spreadTargetId: isSpread ? item.target_warehouse : null,
		spreadQuantity: isSpread ? String(Number(item.target_quantity)) : '',
		removed: false,
	};
}

export function savedTargetCounts(transfer: WarehouseTransferDetail) {
	const counts = new Map<number, number>();
	for (const item of transfer.items) {
		const count = item.target_warehouse_detail?.count;
		if (count != null) counts.set(item.target_warehouse, Number(count));
	}
	return counts;
}

const isValidQuantity = (value: string) => Number.isInteger(Number(value)) && Number(value) > 0;

export function targetIdOf(row: EditRow): number | null {
	if (row.mode === 'spread') return row.spreadTargetId;
	return row.original?.mode === 'same' ? row.original.target.warehouseId : row.source.warehouseId;
}

export const targetQuantityOf = (row: EditRow) => (row.mode === 'spread' ? row.spreadQuantity : row.sourceQuantity);

/** Products of the same model and name in the receiving sklad, for "spread" mode. */
export function spreadTargets(row: EditRow, ctx: EditContext): ProductRef[] {
	const options = (ctx.targetStocks ?? [])
		.filter(
			(stock) =>
				stock.warehouse !== row.source.warehouseId &&
				stock.warehouse_detail?.brand === row.source.brandId &&
				stock.warehouse_detail?.product_category === row.source.categoryId,
		)
		.map((stock) => ({
			warehouseId: stock.warehouse,
			variant: variantLabel(stock.warehouse_detail?.size, ctx.typeName(stock)),
		}));
	const saved = row.original?.mode === 'spread' && ctx.sameDestination ? row.original.target : null;
	return saved && !options.some((o) => o.warehouseId === saved.warehouseId) ? [saved, ...options] : options;
}

export function withMode(row: EditRow, mode: TransferMode, ctx: EditContext): EditRow {
	if (mode === 'same') return { ...row, mode };
	const saved = row.original?.mode === 'spread' && ctx.sameDestination ? row.original : null;
	return {
		...row,
		mode,
		spreadTargetId: saved?.target.warehouseId ?? spreadTargets(row, ctx)[0]?.warehouseId ?? null,
		spreadQuantity: saved ? String(saved.targetQuantity) : '',
	};
}

/** Stock the transfer may use: what is in the sklad now plus what this transfer already took. */
export function availableFor(row: EditRow, rows: EditRow[]) {
	return rows
		.filter((r) => r.source.warehouseId === row.source.warehouseId)
		.reduce((sum, r) => sum + (r.original?.sourceQuantity ?? 0), row.source.count);
}

/** The most this row may send: the available stock without the other rows of the same product. */
export function maxQuantityFor(row: EditRow, rows: EditRow[]) {
	const others = rows
		.filter((r) => r.key !== row.key && !r.removed && r.source.warehouseId === row.source.warehouseId)
		.reduce((sum, r) => sum + Number(r.sourceQuantity), 0);
	return Math.max(0, availableFor(row, rows) - others);
}

function targetCount(warehouseId: number, ctx: EditContext) {
	return (
		ctx.targetStocks?.find((stock) => stock.warehouse === warehouseId)?.count ??
		ctx.savedTargetCounts.get(warehouseId)
	);
}

/** Target stock after saving a confirmed transfer (its saved quantities are already in the stock). */
function targetAfter(warehouseId: number, count: number, rows: EditRow[]) {
	let after = count;
	for (const row of rows) {
		if (row.original?.target.warehouseId === warehouseId) after -= row.original.targetQuantity;
		if (!row.removed && targetIdOf(row) === warehouseId) after += Number(targetQuantityOf(row));
	}
	return after;
}

export interface RowErrors {
	source?: string;
	target?: string;
}

export function rowErrors(row: EditRow, rows: EditRow[], ctx: EditContext): RowErrors {
	const errors: RowErrors = {};
	if (!row.removed) {
		const max = maxQuantityFor(row, rows);
		if (!isValidQuantity(row.sourceQuantity)) errors.source = '0 dan katta butun son kiriting';
		else if (Number(row.sourceQuantity) > max) errors.source = `Yetarli emas, eng ko'pi ${formatNumber(max)}`;

		const targetId = targetIdOf(row);
		const isSavedTarget = ctx.sameDestination && targetId === row.original?.target.warehouseId;
		const isMissing =
			ctx.targetStocks !== null &&
			ctx.targetStocksComplete &&
			!ctx.targetStocks.some((stock) => stock.warehouse === targetId);
		if (row.mode === 'spread' && targetId === null) {
			errors.target =
				ctx.targetStocks === null || spreadTargets(row, ctx).length > 0
					? 'Qabul qilinadigan tovarni tanlang'
					: NO_TARGET_MESSAGE;
		} else if (!isSavedTarget && isMissing) errors.target = NO_TARGET_MESSAGE;
		else if (row.mode === 'spread' && !isValidQuantity(row.spreadQuantity)) {
			errors.target = '0 dan katta butun son kiriting';
		}
	}
	if (ctx.isConfirmed && row.original && !errors.target) {
		const { warehouseId } = row.original.target;
		const count = targetCount(warehouseId, ctx);
		if (count !== undefined && targetAfter(warehouseId, count, rows) < 0) {
			errors.target = `Qabul qiluvchida qaytarishga yetarli emas, hozir ${formatNumber(count)} ta bor`;
		}
	}
	return errors;
}

export function isRowChanged(row: EditRow) {
	const { original } = row;
	return (
		!original ||
		row.removed ||
		row.mode !== original.mode ||
		Number(row.sourceQuantity) !== original.sourceQuantity ||
		targetIdOf(row) !== original.target.warehouseId ||
		Number(targetQuantityOf(row)) !== original.targetQuantity
	);
}

export interface StockEffect {
	warehouseId: number;
	name: string;
	variant: string;
	before: number;
	after: number;
}

/** How saving changes both sklads' stock; the receiving one moves only for a confirmed transfer. */
export function stockEffects(rows: EditRow[], ctx: EditContext): { source: StockEffect[]; target: StockEffect[] } {
	const source = new Map<number, StockEffect>();
	const target = new Map<number, StockEffect>();
	for (const row of rows) {
		const { warehouseId, name, variant, count } = row.source;
		if (!source.has(warehouseId)) {
			const used = rows
				.filter((r) => !r.removed && r.source.warehouseId === warehouseId)
				.reduce((sum, r) => sum + Number(r.sourceQuantity), 0);
			source.set(warehouseId, { warehouseId, name, variant, before: count, after: availableFor(row, rows) - used });
		}
		if (!ctx.isConfirmed) continue;
		const targets = [row.original?.target, targetRefOf(row, ctx)];
		for (const ref of targets) {
			if (!ref || target.has(ref.warehouseId)) continue;
			const before = targetCount(ref.warehouseId, ctx);
			if (before === undefined) continue;
			target.set(ref.warehouseId, { ...ref, name, before, after: targetAfter(ref.warehouseId, before, rows) });
		}
	}
	const moved = (effects: Map<number, StockEffect>) => [...effects.values()].filter((e) => e.before !== e.after);
	return { source: moved(source), target: moved(target) };
}

/** The product the row is received as. */
export function targetRefOf(row: EditRow, ctx: EditContext): ProductRef | null {
	if (row.mode === 'same') return row.original?.mode === 'same' ? row.original.target : row.source;
	return spreadTargets(row, ctx).find((t) => t.warehouseId === row.spreadTargetId) ?? null;
}

export function toItemPayload(row: EditRow): WarehouseTransferItemPayload {
	return {
		source_warehouse_id: row.source.warehouseId,
		target_warehouse_id: targetIdOf(row) as number,
		mode: row.mode,
		source_quantity: Number(row.sourceQuantity),
		target_quantity: Number(targetQuantityOf(row)),
	};
}
