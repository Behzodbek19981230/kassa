import { useState } from 'react';
import { createPortal } from 'react-dom';
import ClaimThumb from '@/pages/BrokenClaimsPage/components/ClaimThumb';
import type { BrokenClaimImage } from '@/services/broken-claim/broken-claim.types';

const GAP = 6;
const PADDING = 8;
const MARGIN = 12;

/** Where the preview goes: beside the thumbnail, kept inside the window. */
function previewLayout(anchor: DOMRect, count: number) {
	const columns = count > 6 ? 4 : count === 4 ? 2 : Math.min(count, 3);
	const tile = count > 6 ? 140 : 190;
	const size = (tiles: number) => tiles * tile + (tiles - 1) * GAP + 2 * PADDING;
	const fit = (start: number, length: number, available: number) =>
		Math.max(MARGIN, Math.min(start, available - length - MARGIN));
	return {
		tile,
		style: {
			gap: GAP,
			padding: PADDING,
			gridTemplateColumns: `repeat(${columns}, ${tile}px)`,
			left: fit(anchor.right + 10, size(columns), window.innerWidth),
			top: fit(anchor.top - 10, size(Math.ceil(count / columns)), window.innerHeight),
		},
	};
}

interface ClaimImagesCellProps {
	images: BrokenClaimImage[];
	label: string;
	onClick: () => void;
}

/** The first picture and "+N"; hovering or focusing it shows them all. */
export default function ClaimImagesCell({ images, label, onClick }: ClaimImagesCellProps) {
	const [anchor, setAnchor] = useState<DOMRect | null>(null);
	if (images.length === 0) return null;
	const preview = anchor && previewLayout(anchor, images.length);

	return (
		<>
			<button
				type='button'
				className='relative block'
				aria-label={`${label}: ${images.length} ta rasm`}
				onMouseEnter={(e) => setAnchor(e.currentTarget.getBoundingClientRect())}
				onMouseLeave={() => setAnchor(null)}
				onFocus={(e) => setAnchor(e.currentTarget.getBoundingClientRect())}
				onBlur={() => setAnchor(null)}
				onClick={onClick}
			>
				<ClaimThumb image={images[0]} className='h-14 w-14' />
				{images.length > 1 && (
					<span className='absolute right-0.5 bottom-0.5 rounded-[3px] bg-black/80 px-1.5 text-[11px] font-bold text-white'>
						+{images.length - 1}
					</span>
				)}
			</button>
			{preview &&
				createPortal(
					<div
						data-testid='claim-images-preview'
						className='pointer-events-none fixed z-[1060] grid rounded-md border border-ca-border bg-ca-silver-light shadow-xl'
						style={preview.style}
					>
						{images.map((image) => (
							<div key={image.id} style={{ width: preview.tile, height: preview.tile }}>
								<ClaimThumb image={image} className='h-full w-full' />
							</div>
						))}
					</div>,
					document.body,
				)}
		</>
	);
}
