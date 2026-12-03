import { useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen';
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/thumbnails.css';
import { resolveMediaUrl } from '@/lib/media';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { useWarehouseImageListQueries } from '@/services/warehouse-image/warehouse-image.queries';
import type { WarehouseImage } from '@/services/warehouse-image/warehouse-image.types';

interface ProductGalleryProps {
	product: CatalogProduct;
	onClose: () => void;
}

function galleryOrder(a: WarehouseImage, b: WarehouseImage) {
	return (
		Number(b.is_main ?? false) - Number(a.is_main ?? false) ||
		(a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER)
	);
}

/** Full-screen images of every size and type of the product, starting with the one shown on its card. */
export default function ProductGallery({ product, onClose }: ProductGalleryProps) {
	const [index, setIndex] = useState(0);

	// One product card can be in several skladlar, and its images are the same in each.
	const mainImages = new Map<number, string | null>();
	const coverVariant = product.variants.find((variant) => variant.thumbnail === product.thumbnail);
	for (const variant of coverVariant ? [coverVariant, ...product.variants] : product.variants) {
		const cardId = catalogCardId(variant);
		mainImages.set(cardId, mainImages.get(cardId) ?? variant.image);
	}

	const imageQueries = useWarehouseImageListQueries([...mainImages.keys()]);
	// Until a card's images load, its main image from the product list is shown.
	const slides = [...mainImages.values()].flatMap((mainImage, i) => {
		const images = [...(imageQueries[i].data?.results ?? [])].sort(galleryOrder).map((image) => image.image);
		return (images.length > 0 ? images : [mainImage]).flatMap((path) => {
			const src = resolveMediaUrl(path);
			return src ? [{ src }] : [];
		});
	});

	return (
		<Lightbox
			open
			close={onClose}
			index={index}
			slides={slides}
			plugins={[Fullscreen, Thumbnails, Zoom]}
			on={{ view: ({ index }) => setIndex(index) }}
			carousel={{ finite: true }}
			zoom={{ maxZoomPixelRatio: 4, zoomInMultiplier: 2 }}
		/>
	);
}
