import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import { STATUS_LABEL } from '@/pages/BrokenClaimsPage/labels';
import type { BrokenClaimHistoryEntry, BrokenClaimStatus } from '@/services/broken-claim/broken-claim.types';

const STEP_CLASS: Record<BrokenClaimStatus, string> = {
	new: 'border-ca-primary',
	accepted: 'border-ca-orange',
	ready: 'border-ca-green',
	taken: 'border-ca-aqua',
	rejected: 'border-ca-red',
};

interface ClaimStepsProps {
	status: BrokenClaimStatus;
	history: BrokenClaimHistoryEntry[];
}

/** The claim's way from "Yangi" to its end, with who moved it and when. */
export default function ClaimSteps({ status, history }: ClaimStepsProps) {
	const steps: BrokenClaimStatus[] =
		status === 'rejected' ? ['new', 'rejected'] : ['new', 'accepted', 'ready', 'taken'];
	const current = steps.indexOf(status);

	return (
		<ol className='my-5 grid gap-2 sm:auto-cols-fr sm:grid-flow-col'>
			{steps.map((step, index) => {
				const isReached = index <= current;
				// A reopened claim has a status twice (the last one counts) and may have later ones it is no longer in.
				const entry = isReached ? history.filter((h) => h.status === step).at(-1) : undefined;
				return (
					<li
						key={step}
						aria-current={index === current ? 'step' : undefined}
						className={cn('border-t-4 pt-2', isReached ? STEP_CLASS[step] : 'border-ca-border')}
					>
						<div className={cn('text-sm font-semibold', isReached && 'text-ca-heading')}>{STATUS_LABEL[step]}</div>
						{entry && (
							<>
								<div>{formatDateTime(entry.time)}</div>
								<div>{entry.user_name}</div>
							</>
						)}
					</li>
				);
			})}
		</ol>
	);
}
