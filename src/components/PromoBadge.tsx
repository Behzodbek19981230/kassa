import type { IconType } from 'react-icons';
import { FaFire, FaGift, FaPercent, FaStar } from 'react-icons/fa';
import { cn } from '@/lib/utils';
import { promoStatusLabel } from '@/services/warehouse/warehouse-promo';
import type { WarehousePromoStatus } from '@/services/warehouse/warehouse.types';

const PROMO_STYLES: Record<Exclude<WarehousePromoStatus, 'regular'>, { icon: IconType; gradient: string }> = {
	new: { icon: FaStar, gradient: 'from-[#10b981] to-[#059669]' },
	sale: { icon: FaFire, gradient: 'from-[#f97316] to-[#ef4444]' },
	discount: { icon: FaPercent, gradient: 'from-[#a855f7] to-[#7c3aed]' },
	'1+1': { icon: FaGift, gradient: 'from-[#f59e0b] to-[#d97706]' },
	'2+1': { icon: FaGift, gradient: 'from-[#ec4899] to-[#db2777]' },
};

const SIZES = {
	sm: 'px-2 py-0.5 text-[10.5px]',
	md: 'px-2.5 py-1 text-xs',
	lg: 'px-3 py-1.5 text-[13px]',
};

interface PromoBadgeProps {
	status: WarehousePromoStatus;
	size?: keyof typeof SIZES;
	className?: string;
}

/** Catalog status pill ("★ YANGI", "1+1"); "Oddiy" gets a plain dashed outline. */
export default function PromoBadge({ status, size = 'md', className }: PromoBadgeProps) {
	const base = cn('inline-flex w-max items-center gap-1 rounded-full leading-tight whitespace-nowrap', SIZES[size], className);
	const style = status === 'regular' ? undefined : PROMO_STYLES[status];
	if (!style) {
		return (
			<span className={cn(base, 'border border-dashed border-ca-field-border-strong font-bold text-ca-heading')}>
				{promoStatusLabel(status)}
			</span>
		);
	}
	const Icon = style.icon;
	return (
		<span
			className={cn(
				base,
				'bg-linear-to-br font-extrabold tracking-wide text-white uppercase shadow-[0_2px_8px_rgba(0,0,0,0.25)]',
				style.gradient,
			)}
		>
			<Icon aria-hidden className='shrink-0 text-[0.9em]' />
			{promoStatusLabel(status)}
		</span>
	);
}
