import { useState } from 'react';
import { FaCheck, FaRegImage } from 'react-icons/fa';
import { resolveMediaUrl } from '@/lib/media';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';

interface ProductCardProps {
	product: CatalogProduct;
	inCart: boolean;
	onOpen: () => void;
	onOpenImages: () => void;
}

export default function ProductCard({ product, inCart, onOpen, onOpenImages }: ProductCardProps) {
	const [failedSrc, setFailedSrc] = useState<string>();
	const src = resolveMediaUrl(product.thumbnail);

	const hasImages = product.variants.some((variant) => variant.image);

	return (
		<div className='relative flex flex-col rounded-xl border border-ca-border bg-ca-silver-light transition-colors hover:border-ca-theme'>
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
				{product.sizesByType.map((line) => (
					<span key={line.typeName} className='text-[13px] text-ca-text'>
						<span className='font-bold text-ca-heading'>{line.typeName}:</span>{' '}
						{line.sizes.map((size) => formatNumber(size)).join(', ')}
					</span>
				))}
			</button>
			{inCart && (
				<span className='pointer-events-none absolute top-[18px] left-[18px] inline-flex items-center gap-1 rounded-full bg-green-700 px-2 py-0.5 text-xs font-bold text-white'>
					<FaCheck className='text-[10px]' /> Savatda
				</span>
			)}
		</div>
	);
}
