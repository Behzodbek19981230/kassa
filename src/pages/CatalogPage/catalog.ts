import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { mergeBrandGroups } from '@/services/warehouse/warehouse.service';
import type {
	WarehouseAllListBrandGroup,
	WarehouseAllListCategoryGroup,
	WarehouseAllListItem,
	WarehouseCatalogPromo,
} from '@/services/warehouse/warehouse.types';

export interface CatalogSize {
	size: string;
	/** This size holds the product's catalog status (★). */
	isPromo: boolean;
}

/** One catalog card: a model + name, with every size and type it is sold in. */
export interface CatalogProduct {
	key: string;
	brandName: string;
	name: string;
	thumbnail: string | null;
	variants: WarehouseAllListItem[];
	/** "Karobka: 10, 12" lines; the one with the promo size comes first. */
	sizesByType: { typeName: string; sizes: CatalogSize[] }[];
	/** The catalog status running now, if any. */
	promo: WarehouseCatalogPromo | null;
}

export interface CatalogBrand {
	id: number;
	name: string;
	products: CatalogProduct[];
}

export interface Catalog {
	/** "Maxsus takliflar": products with a running status, not repeated under their brand. */
	promo: CatalogProduct[];
	brands: CatalogBrand[];
}

function buildProduct(
	brand: WarehouseAllListBrandGroup['brand'],
	{ product_category, warehouses, promo = null }: WarehouseAllListCategoryGroup,
): CatalogProduct {
	const variants = [...warehouses].sort((a, b) => Number(a.size) - Number(b.size));
	const sizes = new Map<string, CatalogSize[]>();
	for (const variant of variants) {
		const typeName = variant.type_name ?? '-';
		sizes.set(typeName, [...(sizes.get(typeName) ?? []), { size: variant.size, isPromo: catalogCardId(variant) === promo?.warehouse_id }]);
	}
	const hasPromo = (line: { sizes: CatalogSize[] }) => Number(line.sizes.some((s) => s.isPromo));
	return {
		key: `${brand.id}-${product_category.id}`,
		brandName: brand.name,
		name: product_category.name,
		thumbnail: warehouses.find((w) => w.thumbnail)?.thumbnail ?? null,
		variants,
		sizesByType: [...sizes]
			.map(([typeName, list]) => ({ typeName, sizes: list }))
			.sort((a, b) => hasPromo(b) - hasPromo(a)),
		promo,
	};
}

/**
 * `groups` are the loaded pages' groups as they arrived. Promo products come first there whatever their brand, so
 * they are split off before merging: otherwise their brands would jump ahead of the normal brand order.
 */
export function buildCatalog(groups: WarehouseAllListBrandGroup[]): Catalog {
	const promoCategoryIds = new Set(
		groups.flatMap((group) =>
			group.product_categories.filter((c) => c.promo).map((c) => c.product_category.id),
		),
	);

	const toBrands = (promo: boolean): CatalogBrand[] => {
		const part = groups
			.map((group) => ({
				...group,
				product_categories: group.product_categories.filter(
					(c) => c.warehouses.length > 0 && promoCategoryIds.has(c.product_category.id) === promo,
				),
			}))
			.filter((group) => group.product_categories.length > 0);
		return mergeBrandGroups(part).map(({ brand, product_categories }) => ({
			id: brand.id,
			name: brand.name,
			products: product_categories.map((category) => buildProduct(brand, category)),
		}));
	};

	return { promo: toBrands(true).flatMap((brand) => brand.products), brands: toBrands(false) };
}
