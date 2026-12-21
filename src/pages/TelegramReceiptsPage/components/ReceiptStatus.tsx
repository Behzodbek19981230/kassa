import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
	RECEIPT_STATUS_OPTIONS,
	type TelegramReceiptState,
	type TelegramReceiptStatus,
} from '@/services/telegram-receipt/telegram-receipt.types';

export const receiptStatusLabels = new Map(RECEIPT_STATUS_OPTIONS.map((o) => [o.value, o.label]));

export const receiptStatusClass: Record<TelegramReceiptStatus, string> = {
	not_sent: 'text-ca-text',
	queued: 'font-semibold text-ca-heading',
	sent: 'text-ca-green',
	failed: 'text-ca-red',
	deleted: 'text-ca-text',
	not_connected: 'text-ca-orange',
};

/** Status options for a "Telegram" column filter. */
export const receiptStatusFilterOptions = RECEIPT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

/** "21.12.2026 09:42" -> "21.12 09:42" (the short form used in the order lists). */
function shortDateTime(value: string) {
	const full = formatDateTime(value);
	const match = /^(\d{2}\.\d{2})\.\d{4} (\d{2}:\d{2})$/.exec(full);
	return match ? `${match[1]} ${match[2]}` : full;
}

/** The "Telegram" cell of the order and debt-payment lists. A row without state counts as not sent. */
export function ReceiptStatusCell({ state }: { state?: TelegramReceiptState | null }) {
	const status = state?.status ?? 'not_sent';
	const label = receiptStatusLabels.get(status) ?? status;
	return (
		<span className={receiptStatusClass[status]} title={state?.error ?? undefined}>
			{label}
			{status === 'sent' && state?.sent_at && ` ${shortDateTime(state.sent_at)}`}
		</span>
	);
}

/** A status with its error, bold, as in the send progress and a day's list. */
export function ReceiptStatusText({
	status,
	error,
	className,
}: {
	status: TelegramReceiptStatus;
	error?: string | null;
	className?: string;
}) {
	const label = receiptStatusLabels.get(status) ?? status;
	if (status === 'failed') {
		return (
			<span className={className}>
				<span className='font-semibold text-ca-red'>{label}</span>
				{error && <span className='text-ca-text'>: {error}</span>}
			</span>
		);
	}
	return <span className={cn('font-semibold', receiptStatusClass[status], className)}>{label}</span>;
}
