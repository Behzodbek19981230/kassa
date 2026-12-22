import { Fragment, useState } from 'react';
import { FaCheck, FaRegImage } from 'react-icons/fa';
import PromoBadge from '@/components/PromoBadge';
import { resolveMediaUrl } from '@/lib/media';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';

interface ProductCardProps {
	product: CatalogProduct;
	inCart: boolean;
	onOpen: () => void;
	onOpenImages: () => void;
	/** Clicking the status badge. */
	onOpenPromo: () => void;
}

const PROMO_TEXT = 'text-amber-600 dark:text-amber-400';

export default function ProductCard({ product, inCart, onOpen, onOpenImages, onOpenPromo }: ProductCardProps) {
	const [failedSrc, setFailedSrc] = useState<string>();
	const src = resolveMediaUrl(product.thumbnail);

	const hasImages = product.variants.some((variant) => variant.image);

	return (
		<div
			className={cn(
				'relative flex flex-col rounded-xl border bg-ca-silver-light transition-colors',
				product.promo
					? 'border-amber-500/60 shadow-[0_0_0_1px_rgba(245,158,11,0.25),0_8px_24px_rgba(245,158,11,0.08)] hover:border-amber-500'
					: 'border-ca-border hover:border-ca-theme',
			)}
		>
			<button
				type='button'
				onClick={hasImages ? onOpenImages : onOpen}
				aria-label={hasImages ? `${product.name} rasmlarini ko'rish` : product.name}
				className={cn(
					'm-2.5 mb-0 flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[#e9edf2] text-[#6b7685]',
					hasImages ? 'cursor-zoom-in' : 'cursor-pointer',
				)}
			>
				{src && src !== failedSrc ? (
					<img
						src={src}
						alt=''
						loading='lazy'
						decoding='async'
						onError={() => setFailedSrc(src)}
						className='h-full w-full object-contain'
					/>
				) : (
					<FaRegImage className='text-4xl' />
				)}
			</button>
			<button
				type='button'
				onClick={onOpen}
				className='flex min-w-0 flex-1 cursor-pointer flex-col gap-1 px-3.5 pt-2.5 pb-3.5 text-left'
			>
				<span className='max-w-full text-base font-bold break-words text-ca-heading'>{product.name}</span>
				<span className='text-sm text-ca-text'>{product.brandName}</span>
				{product.sizesByType.map((line) => {
					const promoLine = line.sizes.some((s) => s.isPromo);
					return (
						<span key={line.typeName} className='text-[13px] text-ca-text'>
							<span className={cn('font-bold', promoLine ? PROMO_TEXT : 'text-ca-heading')}>{line.typeName}:</span>{' '}
							{line.sizes.map((s, i) => (
								<Fragment key={i}>
									{i > 0 && ', '}
									{s.isPromo ? <span className={PROMO_TEXT}>{formatNumber(s.size)} ★</span> : formatNumber(s.size)}
								</Fragment>
							))}
						</span>
					);
				})}
			</button>
			{product.promo?.promo_status && (
				<button
					type='button'
					onClick={onOpenPromo}
					title='Batafsil'
					className='absolute top-2.5 left-2.5 inline-flex cursor-pointer rounded-full'
				>
					<PromoBadge status={product.promo.promo_status} />
				</button>
			)}
			{inCart && (
				<span
					className={cn(
						'pointer-events-none absolute inline-flex items-center gap-1 rounded-full bg-green-700 px-2 py-0.5 text-xs font-bold text-white',
						// The status badge takes the left corner.
						product.promo ? 'right-[18px] bottom-3.5' : 'top-[18px] left-[18px]',
					)}
				>
					<FaCheck className='text-[10px]' /> Savatda
				</span>
			)}
		</div>
	);
}
