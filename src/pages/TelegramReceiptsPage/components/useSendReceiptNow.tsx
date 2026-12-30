import { useState } from 'react';
import JobProgressModal from '@/pages/TelegramReceiptsPage/components/JobProgressModal';
import ResendReceiptsModal from '@/pages/TelegramReceiptsPage/components/ResendReceiptsModal';
import type { TelegramReceiptRow } from '@/services/telegram-receipt/telegram-receipt.types';

/**
 * "Hozir yuborish" on a list row: confirms, sends, then shows the progress. Render `dialogs` in the page rather than in
 * the row, so a list refetch doesn't close them.
 */
export function useSendReceiptNow() {
	const [receipt, setReceipt] = useState<TelegramReceiptRow | null>(null);
	const [job, setJob] = useState<{ id: number; date: string } | null>(null);

	const dialogs = (
		<>
			{receipt && (
				<ResendReceiptsModal
					open
					setOpen={(open) => !open && setReceipt(null)}
					items={[receipt]}
					withPreview
					onSent={(response) => setJob({ id: response.job.id, date: receipt.datetime.slice(0, 10) })}
				/>
			)}
			{job && <JobProgressModal open setOpen={(open) => !open && setJob(null)} jobId={job.id} date={job.date} />}
		</>
	);

	return { sendNow: setReceipt, dialogs };
}
