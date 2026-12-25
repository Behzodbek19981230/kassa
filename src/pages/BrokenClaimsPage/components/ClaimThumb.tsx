import { FaImage, FaSpinner } from 'react-icons/fa';
import { cn } from '@/lib/utils';
import type { BrokenClaimImage } from '@/services/broken-claim/broken-claim.types';

/** A claim picture's thumbnail, or a sign while it is loading or when it could not be fetched. */
export default function ClaimThumb({ image, className }: { image: BrokenClaimImage; className?: string }) {
	const src = image.thumb ?? image.image;
	if (image.state === 'ready' && src) {
		return <img src={src} alt='' className={cn('block rounded-[3px] object-cover', className)} />;
	}
	const isLoading = image.state === 'loading';
	const label = isLoading ? 'Rasm yuklanmoqda' : "Rasmni olib bo'lmadi";
	return (
		<span
			role='img'
			aria-label={label}
			title={label}
			className={cn('flex items-center justify-center rounded-[3px] bg-ca-muted text-ca-text', className)}
		>
			{isLoading ? <FaSpinner className='animate-spin' /> : <FaImage className='text-ca-red' />}
		</span>
	);
}
