import { FaExclamationTriangle } from 'react-icons/fa';
import { Tooltip } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
	RECEIPT_STATE_OPTIONS,
	type TelegramReceiptJobItemStatus,
	type TelegramReceiptRow,
	type TelegramReceiptState,
} from '@/services/telegram-receipt/telegram-receipt.types';

export const receiptStateLabels = new Map(RECEIPT_STATE_OPTIONS.map((o) => [o.value, o.label]));

/** Colors from the API document. */
export const receiptStateClass: Record<TelegramReceiptState, string> = {
	not_sent: 'text-[#94a3b8]',
	not_connected: 'text-[#f59e0b]',
	queued: 'text-[#94a3b8]',
	sent: 'text-[#22c55e]',
	failed: 'text-[#f87171]',
	deleting: 'text-[#94a3b8]',
	deleted: 'text-[#94a3b8]',
};

/** State options for a "Telegram" filter. */
export const receiptStateFilterOptions = RECEIPT_STATE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

/** "21.12.2026 09:42" -> "21.12 09:42" (the short form used in the order lists). */
function shortDateTime(value: string) {
	const full = formatDateTime(value);
	const match = /^(\d{2}\.\d{2})\.\d{4} (\d{2}:\d{2})$/.exec(full);
	return match ? `${match[1]} ${match[2]}` : full;
}

/** Why the receipt is in its state, for a tooltip: the error, or why it cannot be sent. */
export function receiptStateReason(row: Pick<TelegramReceiptRow, 'state' | 'error' | 'cannot_send_reason'>) {
	if (row.state === 'not_connected') return row.cannot_send_reason || undefined;
	return row.error || undefined;
}

/**
 * "Telegram" cell of the order and debt-payment lists. `row` undefined: the state is still loading (or the
 * receipt is unknown to the backend).
 */
export function ReceiptStatusCell({ row, loading }: { row?: TelegramReceiptRow; loading?: boolean }) {
	if (!row) return <span className='text-ca-text'>{loading ? '…' : '—'}</span>;
	const label = receiptStateLabels.get(row.state) ?? row.state;
	const reason = receiptStateReason(row);
	return (
		<span className={cn('inline-flex items-center gap-1', receiptStateClass[row.state])} title={reason}>
			{label}
			{row.state === 'sent' && row.sent_at && ` ${shortDateTime(row.sent_at)}`}
			{row.state === 'sent' && row.error && <FaExclamationTriangle className='text-[#f59e0b]' />}
			{row.state === 'failed' && row.needs_check && <FaExclamationTriangle />}
		</span>
	);
}

/** A receipt's state with its reason spelled out, as in a day's list and the receipt drawer. */
export function ReceiptStateText({
	row,
	className,
}: {
	row: Pick<TelegramReceiptRow, 'state' | 'error' | 'cannot_send_reason' | 'needs_check'>;
	className?: string;
}) {
	const label = receiptStateLabels.get(row.state) ?? row.state;
	const reason = receiptStateReason(row);
	return (
		<span className={className}>
			<span className={cn('font-semibold', receiptStateClass[row.state])}>{label}</span>
			{row.state === 'failed' && row.needs_check && (
				<Tooltip content="Telegram javob bermadi: chek mijozga yetgan bo'lishi ham mumkin">
					<FaExclamationTriangle className='ml-1 inline text-[#f87171]' />
				</Tooltip>
			)}
			{reason && (
				<span className='text-ca-text'>
					: {row.state === 'sent' ? `o'chirib bo'lmadi (${reason})` : reason}
				</span>
			)}
		</span>
	);
}

const jobItemLabels: Record<TelegramReceiptJobItemStatus, string> = {
	queued: 'Navbatda',
	sending: 'Yuborilmoqda',
	sent: 'Yuborildi',
	failed: 'Xato',
	unknown: 'Tekshirish kerak',
	cancelled: 'Bekor qilindi',
	deleting: "O'chirilmoqda",
	deleted: "O'chirildi",
};

const jobItemClass: Record<TelegramReceiptJobItemStatus, string> = {
	queued: 'text-ca-heading',
	sending: 'text-ca-primary',
	sent: 'text-[#22c55e]',
	failed: 'text-[#f87171]',
	unknown: 'text-[#f59e0b]',
	cancelled: 'text-[#94a3b8]',
	deleting: 'text-[#94a3b8]',
	deleted: 'text-[#22c55e]',
};

/** A receipt's state inside a send / delete job. */
export function JobItemStatusText({ status, error }: { status: TelegramReceiptJobItemStatus; error?: string }) {
	return (
		<span>
			<span className={cn('font-semibold', jobItemClass[status])}>{jobItemLabels[status] ?? status}</span>
			{error && <span className='text-ca-text'>: {error}</span>}
		</span>
	);
}
