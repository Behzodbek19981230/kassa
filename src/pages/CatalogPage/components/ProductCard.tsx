import { useState } from 'react';
import { FaCheck, FaRegImage } from 'react-icons/fa';
import { resolveMediaUrl } from '@/lib/media';
import { formatNumber } from '@/lib/number';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';

interface ProductCardProps {
	product: CatalogProduct;
	inCart: boolean;
	onOpen: () => void;
}

export default function ProductCard({ product, inCart, onOpen }: ProductCardProps) {
	const [failedSrc, setFailedSrc] = useState<string>();
	const src = resolveMediaUrl(product.thumbnail);

	return (
		<button
			type='button'
			onClick={onOpen}
			className='flex cursor-pointer flex-col gap-2.5 rounded-xl border border-ca-border bg-ca-silver-light p-2.5 text-left transition-colors hover:border-ca-theme'
		>
			<div className='relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-[#e9edf2] text-[#6b7685]'>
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
				{inCart && (
					<span className='absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-green-700 px-2 py-0.5 text-xs font-bold text-white'>
						<FaCheck className='text-[10px]' /> Savatda
					</span>
				)}
			</div>
			<div className='flex min-w-0 flex-col gap-1 px-1 pb-1'>
				<div className='text-base font-bold break-words text-ca-heading'>{product.name}</div>
				<div className='text-sm text-ca-text'>{product.brandName}</div>
				{product.sizesByType.map((line) => (
					<div key={line.typeName} className='text-[13px] text-ca-text'>
						<span className='font-bold text-ca-heading'>{line.typeName}:</span>{' '}
						{line.sizes.map((size) => formatNumber(size)).join(', ')}
					</div>
				))}
			</div>
		</button>
	);
}
