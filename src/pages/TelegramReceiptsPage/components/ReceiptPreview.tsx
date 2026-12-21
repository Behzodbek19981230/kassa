import type { ReactNode } from 'react';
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

/** A Telegram-like bubble: the receipt image(s) and the caption under them. */
export function ReceiptBubble({ images, caption }: { images?: string[]; caption?: string | null }) {
	return (
		<div className='rounded-[6px] bg-[#7fb58a] p-3'>
			<div className='overflow-hidden rounded-[8px] bg-white text-[#1f2328] shadow-sm'>
				{images?.map((src, index) => (
					<img key={index} src={src} alt='Chek rasmi' className='block w-full border-b border-black/10' />
				))}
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
