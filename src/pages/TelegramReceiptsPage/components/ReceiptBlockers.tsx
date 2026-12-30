import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { FaCheck, FaExclamationTriangle, FaExternalLinkAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { errorBlockers } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import { useReviewDebtRepaymentMutation } from '@/services/debt-repayment/debt-repayment.queries';
import {
	receiptKey,
	receiptLabel,
	type TelegramReceiptBlocker,
} from '@/services/telegram-receipt/telegram-receipt.types';
import { useReviewVozvratOrderMutation } from '@/services/vozvrat/vozvrat.queries';

/** The page a blocking record is looked at on: a vozvrat has its own, a payment is found in the list by day and client. */
function blockerPath({ type, id, date, client }: TelegramReceiptBlocker) {
	if (type === 'vozvrat') return `/vozvrat-order-history/${id}`;
	const params = new URLSearchParams({ tab: 'debt-repayments', payment: String(id) });
	if (date) params.set('payment_date', date);
	if (client) params.set('payment_client', String(client));
	return `/customer-order-history?${params.toString()}`;
}

interface ReceiptBlockersProps {
	blockers: TelegramReceiptBlocker[];
	/** Shown once all of them are approved: what happens to the receipts, or what to do next. */
	doneText: string;
}

/** The unapproved debt payments and vozvrats that hold receipts back, each with "Tasdiqlash" and "Ochish". */
export default function ReceiptBlockers({ blockers, doneText }: ReceiptBlockersProps) {
	const queryClient = useQueryClient();
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canReviewDebtRepayment, canReviewVozvrat } = usePermissions();
	const reviewDebt = useReviewDebtRepaymentMutation();
	const reviewVozvrat = useReviewVozvratOrderMutation();
	const [approved, setApproved] = useState<Set<string>>(new Set());
	const [pendingKey, setPendingKey] = useState<string | null>(null);

	const isAllApproved = blockers.every((blocker) => approved.has(receiptKey(blocker)));

	async function handleApprove(blocker: TelegramReceiptBlocker) {
		const key = receiptKey(blocker);
		setPendingKey(key);
		try {
			await (blocker.type === 'vozvrat' ? reviewVozvrat : reviewDebt).mutateAsync(blocker.id);
			setApproved((prev) => new Set(prev).add(key));
			// The receipts' waiting reasons in the lists have changed.
			void queryClient.invalidateQueries({ queryKey: ['telegram-receipts', 'list'] });
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Tasdiqlab bo'lmadi") });
		} finally {
			setPendingKey(null);
		}
	}

	return (
		<div role='alert' className='mb-3 rounded-[3px] border border-[#f59e0b]/50 bg-[#f59e0b]/10 p-2.5'>
			<p className='mb-2 flex items-center gap-1.5 font-semibold text-[#f59e0b]'>
				<FaExclamationTriangle className='shrink-0' /> Avval tasdiqlanishi kerak: {blockers.length} ta
			</p>
			<div className='max-h-60 divide-y divide-ca-border overflow-y-auto'>
				{blockers.map((blocker) => {
					const key = receiptKey(blocker);
					const canApprove = canWrite && (blocker.type === 'vozvrat' ? canReviewVozvrat : canReviewDebtRepayment);
					const time = blocker.datetime ? formatDateTime(blocker.datetime) : blocker.date && formatDate(blocker.date);
					const who = [blocker.client_name, blocker.client_phone].filter(Boolean).join(', ');
					return (
						<div key={key} className='flex flex-wrap items-center justify-between gap-2 py-2'>
							<div className='min-w-0'>
								<div className='font-semibold text-ca-heading'>
									{receiptLabel(blocker)}
									{blocker.amount != null && `: ${formatNumber(blocker.amount, 2)} $`}
								</div>
								{who && <div>{who}</div>}
								{blocker.debt_before != null && blocker.debt_after != null && (
									<div>
										Qarzi: {formatNumber(blocker.debt_before, 2)} $ → {formatNumber(blocker.debt_after, 2)} $
									</div>
								)}
								<div className='text-[11px]'>
									{[time, blocker.created_by && `kiritgan: ${blocker.created_by}`].filter(Boolean).join(', ')}
								</div>
							</div>
							<div className='flex items-center gap-1.5'>
								{/* A new tab, so that this window stays. `opener`: a session that isn't remembered lives in sessionStorage. */}
								<Button variant='white' size='sm' asChild>
									<Link to={blockerPath(blocker)} target='_blank' rel='opener'>
										<FaExternalLinkAlt className='mr-1.5' /> Ochish
									</Link>
								</Button>
								{approved.has(key) ? (
									<span className='flex items-center gap-1 font-semibold text-ca-green'>
										<FaCheck /> Tasdiqlandi
									</span>
								) : (
									canApprove && (
										<Button
											type='button'
											variant='success'
											size='sm'
											loading={pendingKey === key}
											disabled={pendingKey !== null}
											onClick={() => handleApprove(blocker)}
										>
											<FaCheck className='mr-1.5' /> Tasdiqlash
										</Button>
									)
								)}
							</div>
						</div>
					);
				})}
			</div>
			{isAllApproved && <p className='mt-2 font-semibold text-ca-green'>{doneText}</p>}
		</div>
	);
}

/** Why nothing was sent: the records to approve first, or else the backend's message. */
export function SendErrorNotice({ error }: { error: unknown }) {
	const ref = useRef<HTMLDivElement>(null);
	const blockers = errorBlockers(error);

	// The send button is at the bottom of a window that may be scrolled down.
	useEffect(() => {
		ref.current?.scrollIntoView({ block: 'nearest' });
	}, []);

	return (
		<div ref={ref}>
			{blockers.length > 0 ? (
				<ReceiptBlockers blockers={blockers} doneText={BLOCKERS_RETRY_TEXT} />
			) : (
				<div
					role='alert'
					className='mb-3 flex gap-1.5 rounded-[3px] border border-[#f87171]/50 bg-[#f87171]/10 p-2.5 font-semibold text-[#f87171]'
				>
					<FaExclamationTriangle className='mt-0.5 shrink-0' />
					<span className='min-w-0 whitespace-pre-line break-words'>{getApiErrorMessage(error, "Yuborib bo'lmadi")}</span>
				</div>
			)}
		</div>
	);
}

/** For a send started without a window of its own. */
export function SendErrorModal({ error, onClose }: { error: unknown; onClose: () => void }) {
	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-[560px]'>
				<ModalHeader>
					<ModalTitle>Cheklar yuborilmadi</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<SendErrorNotice error={error} />
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Yopish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}

const BLOCKERS_RETRY_TEXT = 'Tasdiqlandi. Endi chekni qaytadan yuboring.';
