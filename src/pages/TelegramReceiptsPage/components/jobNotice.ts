import {
	SKIP_REASON_LABELS,
	type TelegramReceiptJobResponse,
	type TelegramReceiptSkipReason,
} from '@/services/telegram-receipt/telegram-receipt.types';

/** "2 ta botga ulanmagan, 1 ta oldin yuborilgan" for the receipts the backend left out of a job; '' if none. */
export function skippedSummary(skipped: TelegramReceiptJobResponse['skipped']) {
	const byReason = new Map<TelegramReceiptSkipReason, number>();
	skipped.forEach((s) => byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1));
	return Array.from(byReason, ([reason, count]) => `${count} ta ${SKIP_REASON_LABELS[reason] ?? reason}`).join(', ');
}
