import { FaExclamationTriangle } from 'react-icons/fa';
import { Skeleton } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { useTelegramReceiptPreviewQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import type { TelegramReceiptRef } from '@/services/telegram-receipt/telegram-receipt.types';

/** A Telegram-like bubble showing what the client receives: the receipt image and its caption. */
export function ReceiptBubble({ imageUrl, caption }: { imageUrl?: string | null; caption?: string | null }) {
	return (
		<div className='rounded-[6px] bg-[#7fb58a] p-3'>
			<div className='overflow-hidden rounded-[8px] bg-white text-[#1f2328] shadow-sm'>
				{imageUrl && (
					<a href={imageUrl} target='_blank' rel='noreferrer'>
						<img src={imageUrl} alt='Chek rasmi' className='block w-full border-b border-black/10' />
					</a>
				)}
				{caption && <div className='p-3 text-xs leading-5 whitespace-pre-wrap'>{caption}</div>}
			</div>
		</div>
	);
}

/** The preview of one receipt, built by the backend from current data. */
export default function ReceiptPreview({ receipt }: { receipt: TelegramReceiptRef | null }) {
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
	return <ReceiptBubble imageUrl={data.image_url} caption={data.caption} />;
}
