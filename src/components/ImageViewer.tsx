import { useEffect } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { Modal, ModalContent, ModalTitle } from '@/components/ui';

interface ImageViewerProps {
	images: string[];
	index: number;
	onIndexChange: (index: number) => void;
	onClose: () => void;
}

const ARROW_CLASS =
	'absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-lg text-white hover:bg-black/80';

/** Full-size pictures over the page; the arrow keys go through them. */
export default function ImageViewer({ images, index, onIndexChange, onClose }: ImageViewerProps) {
	const many = images.length > 1;

	useEffect(() => {
		if (!many) return;
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'ArrowLeft') onIndexChange((index - 1 + images.length) % images.length);
			if (event.key === 'ArrowRight') onIndexChange((index + 1) % images.length);
		}
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [many, index, images.length, onIndexChange]);

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='w-fit max-w-[95vw] overflow-hidden' aria-describedby={undefined}>
				<ModalTitle className='px-[15px] py-3 pr-10'>
					Rasm {many && `${index + 1} / ${images.length}`}
				</ModalTitle>
				<div className='relative'>
					<img src={images[index]} alt='' className='max-h-[82vh] min-h-40 min-w-60 object-contain' />
					{many && (
						<>
							<button
								type='button'
								aria-label='Oldingi rasm'
								className={`${ARROW_CLASS} left-3`}
								onClick={() => onIndexChange((index - 1 + images.length) % images.length)}
							>
								<FaChevronLeft />
							</button>
							<button
								type='button'
								aria-label='Keyingi rasm'
								className={`${ARROW_CLASS} right-3`}
								onClick={() => onIndexChange((index + 1) % images.length)}
							>
								<FaChevronRight />
							</button>
						</>
					)}
				</div>
			</ModalContent>
		</Modal>
	);
}
