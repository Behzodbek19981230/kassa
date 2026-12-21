import { useEffect, useState, type ReactNode } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import { Skeleton } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { useTelegramReceiptPreviewQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import type { TelegramReceiptRef } from '@/services/telegram-receipt/telegram-receipt.types';

/**
 * Telegram HTML caption -> React nodes. Only `<b>` is kept; everything else is shown as plain text, so no markup
 * from the caption (or a client name in it) ever reaches the DOM as HTML. DOMParser does not run scripts.
 */
function renderCaption(caption: string): ReactNode[] {
	const doc = new DOMParser().parseFromString(`<div>${caption}</div>`, 'text/html');
	const root = doc.body.firstElementChild;
	if (!root) return [caption];
	return Array.from(root.childNodes).map((node, index) =>
		node.nodeName === 'B' ? <b key={index}>{node.textContent}</b> : node.textContent,
	);
}

/** Widest the receipt image is ever shown (the drawer, on a HiDPI screen); anything larger is wasted memory. */
const MAX_IMAGE_WIDTH = 1200;

/**
 * The receipt image, scaled down to MAX_IMAGE_WIDTH. The preview API sends each page as a full-resolution JPEG
 * data URL: put straight into <img>, Chrome keeps the whole bitmap decoded (on the GPU) however small it is shown,
 * and a few of them were enough to make text vanish across the app until a reload. `createImageBitmap` decodes
 * the file straight at the smaller size, and the result is shown from a small blob URL instead.
 * Returns null while scaling.
 */
function useScaledImage(src: string) {
	const [url, setUrl] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		let objectUrl: string | null = null;
		setUrl(null);

		(async () => {
			try {
				const blob = await (await fetch(src)).blob();
				const probe = await createImageBitmap(blob);
				const { width, height } = probe;
				probe.close();
				if (width <= MAX_IMAGE_WIDTH) {
					objectUrl = URL.createObjectURL(blob);
				} else {
					const targetHeight = Math.round((height * MAX_IMAGE_WIDTH) / width);
					const bitmap = await createImageBitmap(blob, {
						resizeWidth: MAX_IMAGE_WIDTH,
						resizeHeight: targetHeight,
						resizeQuality: 'high',
					});
					const canvas = document.createElement('canvas');
					canvas.width = bitmap.width;
					canvas.height = bitmap.height;
					canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
					bitmap.close();
					const scaled = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
					canvas.width = canvas.height = 0; // free the canvas backing store now, not at GC
					if (!scaled) throw new Error('toBlob failed');
					objectUrl = URL.createObjectURL(scaled);
				}
				if (cancelled) URL.revokeObjectURL(objectUrl);
				else setUrl(objectUrl);
			} catch {
				// A browser without createImageBitmap options, or a broken image: show the original rather than nothing.
				if (!cancelled) setUrl(src);
			}
		})();

		return () => {
			cancelled = true;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [src]);

	return url;
}

function ReceiptImage({ src }: { src: string }) {
	const url = useScaledImage(src);
	if (!url) return <Skeleton className='h-64 w-full rounded-none' />;
	return <img src={url} alt='Chek rasmi' className='block w-full border-b border-black/10' />;
}

/** A Telegram-like bubble: the receipt image(s) and the caption under them. */
export function ReceiptBubble({ images, caption }: { images?: string[]; caption?: string | null }) {
	return (
		<div className='rounded-[6px] bg-[#7fb58a] p-3'>
			<div className='overflow-hidden rounded-[8px] bg-white text-[#1f2328] shadow-sm'>
				{images?.map((src, index) => <ReceiptImage key={index} src={src} />)}
				{caption && <div className='p-3 text-xs leading-5 whitespace-pre-wrap'>{renderCaption(caption)}</div>}
			</div>
		</div>
	);
}

/** What the client receives for one receipt, built by the backend from current data. */
export default function ReceiptPreview({ receipt, withCaption = true }: { receipt: TelegramReceiptRef | null; withCaption?: boolean }) {
	const { data, isLoading, isError, error } = useTelegramReceiptPreviewQuery(receipt);

	if (!receipt) {
		return <p className='py-6 text-center text-ca-text'>Namunani ko'rish uchun chek tanlang</p>;
	}
	if (isLoading) return <Skeleton className='h-64 w-full' />;
	if (isError || !data) {
		return (
			<div className='flex items-center gap-2 py-6 text-ca-red'>
				<FaExclamationTriangle /> {getApiErrorMessage(error, "Namunani yuklab bo'lmadi")}
			</div>
		);
	}
	return <ReceiptBubble images={data.images} caption={withCaption ? data.caption : null} />;
}
