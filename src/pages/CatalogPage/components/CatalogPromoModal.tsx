import PromoBadge from '@/components/PromoBadge';
import { Button, Modal, ModalContent, ModalTitle } from '@/components/ui';
import { formatDate } from '@/lib/date';
import { formatNumber } from '@/lib/number';
import { promoDaysLeftText } from '@/services/warehouse/warehouse-promo';
import type { WarehouseCatalogPromo } from '@/services/warehouse/warehouse.types';

interface CatalogPromoModalProps {
	productName: string;
	brandName: string;
	promo: WarehouseCatalogPromo;
	onClose: () => void;
}

/** "20.12.2026 — 31.12.2026" / "31.12.2026 gacha" / "20.12.2026 dan"; empty without dates. */
function periodText({ from, until }: WarehouseCatalogPromo) {
	if (from && until) return `${formatDate(from)} — ${formatDate(until)}`;
	if (until) return `${formatDate(until)} gacha`;
	return from ? `${formatDate(from)} dan` : '';
}

/** Opened from a catalog card's status badge: what the offer is and until when. */
export default function CatalogPromoModal({ productName, brandName, promo, onClose }: CatalogPromoModalProps) {
	const dates = [periodText(promo), promoDaysLeftText(promo.days_left)].filter(Boolean).join(' · ');

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-[400px] rounded-2xl p-5' aria-describedby={undefined}>
				<PromoBadge status={promo.status} size='lg' />
				<ModalTitle className='mt-3 text-lg font-extrabold break-words'>{productName}</ModalTitle>
				<p className='text-sm text-ca-text'>
					{brandName} · {promo.type_name} {formatNumber(promo.size)}
				</p>
				{promo.note && (
					<p className='mt-3 rounded-xl bg-amber-500/10 px-3.5 py-3 text-[15px] font-semibold break-words whitespace-pre-line text-amber-800 dark:text-amber-200'>
						{promo.note}
					</p>
				)}
				{dates && <p className='mt-3 text-sm font-bold text-ca-red'>⏰ {dates}</p>}
				<Button type='button' variant='primary' size='lg' className='mt-4 w-full rounded-xl font-bold' onClick={onClose}>
					Yopish
				</Button>
			</ModalContent>
		</Modal>
	);
}
