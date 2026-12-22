import PromoInfoModal from '@/components/PromoInfoModal';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { useWarehouseQuery } from '@/services/warehouse/warehouse.queries';
import type { WarehouseAllListItem } from '@/services/warehouse/warehouse.types';

interface CatalogPromoModalProps {
	product: CatalogProduct;
	promo: WarehouseAllListItem;
	onClose: () => void;
}

/** Note and dates of a catalog card's status. */
export default function CatalogPromoModal({ product, promo, onClose }: CatalogPromoModalProps) {
	// The list may send only the status; the note and dates then come from the product itself.
	const isComplete = promo.promo_note !== undefined && promo.promo_until !== undefined;
	const { data, isLoading, error } = useWarehouseQuery(isComplete ? undefined : catalogCardId(promo));

	return (
		<PromoInfoModal
			open
			setOpen={(open) => !open && onClose()}
			promo={data ?? promo}
			productLabel={`${product.brandName} · ${product.name} · ${formatNumber(promo.size)} / ${promo.type_name ?? '-'}`}
			isLoading={isLoading}
			error={error ? getApiErrorMessage(error, 'Xatolik yuz berdi') : undefined}
		/>
	);
}
