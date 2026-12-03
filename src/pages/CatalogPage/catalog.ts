import type { WarehouseAllListBrandGroup, WarehouseAllListItem } from '@/services/warehouse/warehouse.types';

/** One catalog card: a model + name, with every size and type it is sold in. */
export interface CatalogProduct {
	key: string;
	brandName: string;
	name: string;
	thumbnail: string | null;
	variants: WarehouseAllListItem[];
	/** "Karobka: 10, 12" lines. */
	sizesByType: { typeName: string; sizes: string[] }[];
}

export interface CatalogBrand {
	id: number;
	name: string;
	products: CatalogProduct[];
}

export function buildCatalog(groups: WarehouseAllListBrandGroup[]): CatalogBrand[] {
	return groups
		.map(({ brand, product_categories }) => ({
			id: brand.id,
			name: brand.name,
			products: product_categories
				.filter((category) => category.warehouses.length > 0)
				.map(({ product_category, warehouses }) => {
					const variants = [...warehouses].sort((a, b) => Number(a.size) - Number(b.size));
					const sizes = new Map<string, string[]>();
					for (const variant of variants) {
						const typeName = variant.type_name ?? '-';
						sizes.set(typeName, [...(sizes.get(typeName) ?? []), variant.size]);
					}
					return {
						key: `${brand.id}-${product_category.id}`,
						brandName: brand.name,
						name: product_category.name,
						thumbnail: warehouses.find((w) => w.thumbnail)?.thumbnail ?? null,
						variants,
						sizesByType: [...sizes].map(([typeName, list]) => ({ typeName, sizes: list })),
					};
				}),
		}))
		.filter((brand) => brand.products.length > 0);
}
