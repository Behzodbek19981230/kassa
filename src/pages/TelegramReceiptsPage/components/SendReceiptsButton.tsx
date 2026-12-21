import { useState } from 'react';
import { FaPaperPlane } from 'react-icons/fa';
import { Button } from '@/components/ui';
import SendProgressModal from '@/pages/TelegramReceiptsPage/components/SendProgressModal';
import SendReceiptsModal from '@/pages/TelegramReceiptsPage/components/SendReceiptsModal';
import type { TelegramReceiptType } from '@/services/telegram-receipt/telegram-receipt.types';

/** "Telegramga yuborish" in a list's panel header: pick receipts, send them, then watch the progress. */
export default function SendReceiptsButton({ defaultType }: { defaultType: TelegramReceiptType }) {
	const [sendOpen, setSendOpen] = useState(false);
	const [batchId, setBatchId] = useState<number | null>(null);

	return (
		<>
			<Button type='button' variant='white' size='sm' onClick={() => setSendOpen(true)}>
				<FaPaperPlane className='mr-1.5' /> Telegramga yuborish
			</Button>
			{sendOpen && (
				<SendReceiptsModal
					open={sendOpen}
					setOpen={setSendOpen}
					defaultType={defaultType}
					onSent={(batch) => setBatchId(batch.id)}
				/>
			)}
			{batchId != null && (
				<SendProgressModal open setOpen={(open) => !open && setBatchId(null)} batchId={batchId} />
			)}
		</>
	);
}
