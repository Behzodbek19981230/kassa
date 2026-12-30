import { FaExclamationTriangle } from 'react-icons/fa';
import { Tooltip } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
	RECEIPT_STATE_OPTIONS,
	type TelegramReceiptJobItemStatus,
	type TelegramReceiptRow,
	type TelegramReceiptRef,
	type TelegramReceiptState,
	type TelegramReceiptType,
	RECEIPT_TYPE_SHORT_LABELS,
} from '@/services/telegram-receipt/telegram-receipt.types';

export const receiptStateLabels = new Map(RECEIPT_STATE_OPTIONS.map((o) => [o.value, o.label]));

/**
 * Text colors, from the API document; "Navbatda" and the delete states get their own color instead of its grey so
 * each state can be told apart at a glance ("O'chirilgan" is pink because the document gives violet to "Kutilmoqda").
 */
export const receiptStateClass: Record<TelegramReceiptState, string> = {
	not_sent: 'text-[#94a3b8]',
	not_connected: 'text-[#f59e0b]',
	waiting: 'text-[#a78bfa]',
	queued: 'text-[#38bdf8]',
	sent: 'text-[#22c55e]',
	failed: 'text-[#f87171]',
	deleting: 'text-[#c4b5fd]',
	deleted: 'text-[#f472b6]',
};

/** The same colors as a tinted badge (background + border), for the day list and the receipt drawer. */
const receiptStateBadgeClass: Record<TelegramReceiptState, string> = {
	not_sent: 'border-[#94a3b8]/40 bg-[#94a3b8]/15 text-[#94a3b8]',
	not_connected: 'border-[#f59e0b]/40 bg-[#f59e0b]/15 text-[#f59e0b]',
	waiting: 'border-[#a78bfa]/40 bg-[#a78bfa]/15 text-[#a78bfa]',
	queued: 'border-[#38bdf8]/40 bg-[#38bdf8]/15 text-[#38bdf8]',
	sent: 'border-[#22c55e]/40 bg-[#22c55e]/15 text-[#22c55e]',
	failed: 'border-[#f87171]/40 bg-[#f87171]/15 text-[#f87171]',
	deleting: 'border-[#c4b5fd]/40 bg-[#c4b5fd]/15 text-[#c4b5fd]',
	deleted: 'border-[#f472b6]/40 bg-[#f472b6]/15 text-[#f472b6]',
};

const BADGE =
	'inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-xs font-semibold whitespace-nowrap';

const receiptTypeBadgeClass: Record<TelegramReceiptType, string> = {
	order: 'border-[#348fe2]/40 bg-[#348fe2]/15 text-[#348fe2]',
	debt: 'border-[#14b8a6]/40 bg-[#14b8a6]/15 text-[#14b8a6]',
	vozvrat: 'border-[#ef4444]/40 bg-[#ef4444]/15 text-[#ef4444]',
};

/** "Chek" cell: the receipt type as a colored badge (order blue, debt payment teal, vozvrat red) and its number in bold. */
export function ReceiptTypeNumber({ receipt }: { receipt: TelegramReceiptRef }) {
	return (
		<span className='inline-flex items-center gap-2 whitespace-nowrap'>
			<span className={cn(BADGE, receiptTypeBadgeClass[receipt.type])}>{RECEIPT_TYPE_SHORT_LABELS[receipt.type]}</span>
			<span className='font-bold text-ca-heading'>№ {receipt.id}</span>
		</span>
	);
}

/** State options for a "Telegram" filter. */
export const receiptStateFilterOptions = RECEIPT_STATE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

/** "21.12.2026 09:42" -> "21.12 09:42" (the short form used in the order lists). */
function shortDateTime(value: string) {
	const full = formatDateTime(value);
	const match = /^(\d{2}\.\d{2})\.\d{4} (\d{2}:\d{2})$/.exec(full);
	return match ? `${match[1]} ${match[2]}` : full;
}

/** Why the receipt is in its state, for a tooltip: the error, what it waits for, or why it cannot be sent. */
export function receiptStateReason(
	row: Pick<TelegramReceiptRow, 'state' | 'error' | 'cannot_send_reason' | 'waiting_reason'>,
) {
	if (row.state === 'waiting') return row.waiting_reason || undefined;
	if (row.state === 'not_connected') return row.cannot_send_reason || undefined;
	return row.error || undefined;
}

/** What the send button does for a receipt in this state. */
export function sendActionLabel(state: TelegramReceiptState) {
	if (state === 'waiting') return 'Hozir yuborish';
	return state === 'not_sent' ? 'Yuborish' : 'Qayta yuborish';
}

/** Sending a waiting receipt also sends the ones the client's queue holds before it. */
export const WAITING_SEND_WARNING = "Mijozning oldingi kutayotgan cheklari ham yuboriladi";

/**
 * "Telegram" cell of the order, debt-payment and vozvrat lists. `row` undefined: the state is still loading (or the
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
	row: Pick<TelegramReceiptRow, 'state' | 'error' | 'cannot_send_reason' | 'waiting_reason' | 'needs_check'>;
	className?: string;
}) {
	const label = receiptStateLabels.get(row.state) ?? row.state;
	const reason = receiptStateReason(row);
	return (
		<span className={cn('inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5', className)}>
			<span className={cn(BADGE, receiptStateBadgeClass[row.state])}>
				{label}
				{row.state === 'failed' && row.needs_check && (
					<Tooltip content="Telegram javob bermadi: chek mijozga yetgan bo'lishi ham mumkin">
						<FaExclamationTriangle />
					</Tooltip>
				)}
			</span>
			{reason && (
				<span className='text-ca-text'>
					{row.state === 'sent' ? `o'chirib bo'lmadi (${reason})` : reason}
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
