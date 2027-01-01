import { useState } from 'react';
import WarehouseProductImagesModal from '@/pages/WarehouseProductsPage/components/WarehouseProductImagesModal';
import WarehouseProductThumbnail from '@/pages/WarehouseProductsPage/components/WarehouseProductThumbnail';
import { useWarehouseImageListQuery } from '@/services/warehouse-image/warehouse-image.queries';

interface ProductImageCellProps {
	/** Product card id. */
	warehouseId: number;
	brandName: string;
	categoryName: string;
	/** The card's picture as the product list has it; left out by lists that carry none, then it is looked up. */
	image?: string | null;
	thumbnail?: string | null;
}

/** A row's picture; a click opens the product's gallery without reaching the row's own click. */
export default function ProductImageCell({ warehouseId, brandName, categoryName, image, thumbnail }: ProductImageCellProps) {
	const [open, setOpen] = useState(false);
	const lookup = useWarehouseImageListQuery(image === undefined ? { warehouse: warehouseId, limit: 100 } : undefined);
	const source = image === undefined ? (lookup.data?.results[0]?.image ?? null) : image;

	return (
		// The gallery is a portal, but React still bubbles its clicks through here, so they are stopped as well.
		<div className='w-9' onClick={(e) => e.stopPropagation()}>
			<WarehouseProductThumbnail item={{ image: thumbnail || source }} onClick={() => setOpen(true)} />
			{open && (
				<WarehouseProductImagesModal
					open
					setOpen={setOpen}
					item={{
						id: warehouseId,
						type_sklad_id: null,
						brand_name: brandName,
						product_category_name: categoryName,
						image: source,
					}}
				/>
			)}
		</div>
	);
}
