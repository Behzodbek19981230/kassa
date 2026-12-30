import {
	receiptLabel,
	SKIP_REASON_LABELS,
	type TelegramReceiptJobResponse,
	type TelegramReceiptSkipReason,
} from '@/services/telegram-receipt/telegram-receipt.types';

/**
 * "2 ta botga ulanmagan, 1 ta avval tasdiqlanishi kerak (Qarz to'lovi № 77)" for the receipts the backend left out of a
 * job; '' if none.
 */
export function skippedSummary(skipped: TelegramReceiptJobResponse['skipped']) {
	const byReason = new Map<TelegramReceiptSkipReason, number>();
	skipped.forEach((s) => byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1));
	// Many receipts can wait for the same payment or vozvrat: each is named once.
	const blockers = new Set(skipped.flatMap((s) => (s.blocked_by ? [receiptLabel(s.blocked_by)] : [])));
	return Array.from(byReason, ([reason, count]) => {
		const text = `${count} ta ${SKIP_REASON_LABELS[reason] ?? reason}`;
		return reason === 'not_approved' && blockers.size > 0 ? `${text} (${[...blockers].join(', ')})` : text;
	}).join(', ');
}
