import { useState } from 'react';
import { FaPaperPlane, FaSpinner } from 'react-icons/fa';
import { Button } from '@/components/ui';
import JobProgressModal from '@/pages/TelegramReceiptsPage/components/JobProgressModal';
import { skippedBlockers } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import SendReceiptsModal from '@/pages/TelegramReceiptsPage/components/SendReceiptsModal';
import { useActiveTelegramReceiptJobsQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import type { TelegramReceiptBlocker, TelegramReceiptType } from '@/services/telegram-receipt/telegram-receipt.types';

/**
 * "Telegramga yuborish" in a list's panel header: pick receipts, send them, watch the progress. A job still running
 * (e.g. after a page reload) gets its own button that brings the progress window back.
 */
export default function SendReceiptsButton({ defaultType }: { defaultType: TelegramReceiptType }) {
	const [sendOpen, setSendOpen] = useState(false);
	const [job, setJob] = useState<{ id: number; date: string | null; blockers?: TelegramReceiptBlocker[] } | null>(null);
	const { data: activeJobs } = useActiveTelegramReceiptJobsQuery(true);
	const runningJob = activeJobs?.find((j) => j.status === 'running');

	return (
		<>
			{runningJob && !job && (
				<Button type='button' variant='white' size='sm' onClick={() => setJob({ id: runningJob.id, date: null })}>
					<FaSpinner className='mr-1.5 animate-spin' />
					{runningJob.action === 'delete' ? "O'chirilmoqda" : 'Yuborilmoqda'} ({runningJob.total - runningJob.queued}/
					{runningJob.total})
				</Button>
			)}
			<Button type='button' variant='white' size='sm' onClick={() => setSendOpen(true)}>
				<FaPaperPlane className='mr-1.5' /> Telegramga yuborish
			</Button>
			{sendOpen && (
				<SendReceiptsModal
					open={sendOpen}
					setOpen={setSendOpen}
					defaultType={defaultType}
					onSent={(response, date) => setJob({ id: response.job.id, date, blockers: skippedBlockers(response.skipped) })}
				/>
			)}
			{job && (
				<JobProgressModal open setOpen={(open) => !open && setJob(null)} jobId={job.id} date={job.date} blockers={job.blockers} />
			)}
		</>
	);
}
