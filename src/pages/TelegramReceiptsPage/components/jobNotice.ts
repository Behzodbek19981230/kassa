import { isAxiosError } from 'axios';
import {
	receiptKey,
	receiptLabel,
	SKIP_REASON_LABELS,
	type TelegramReceiptBlocker,
	type TelegramReceiptJobResponse,
	type TelegramReceiptSkipReason,
} from '@/services/telegram-receipt/telegram-receipt.types';

/** What has to be approved before the skipped receipts can go, each record once. */
export function skippedBlockers(skipped: TelegramReceiptJobResponse['skipped']): TelegramReceiptBlocker[] {
	const blockers = skipped.flatMap((s) => (s.blocked_by ? [s.blocked_by] : []));
	return [...new Map(blockers.map((blocker) => [receiptKey(blocker), blocker])).values()];
}

/** The same for a send refused as a whole (400); empty for any other error. */
export function errorBlockers(err: unknown): TelegramReceiptBlocker[] {
	if (!isAxiosError(err)) return [];
	const blockers = (err.response?.data as { blockers?: unknown } | undefined)?.blockers;
	return Array.isArray(blockers) ? (blockers as TelegramReceiptBlocker[]) : [];
}

/**
 * "2 ta botga ulanmagan, 1 ta avval tasdiqlanishi kerak (Qarz to'lovi № 77)" for the receipts the backend left out of a
 * job; '' if none.
 */
export function skippedSummary(skipped: TelegramReceiptJobResponse['skipped']) {
	const byReason = new Map<TelegramReceiptSkipReason, number>();
	skipped.forEach((s) => byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1));
	// Many receipts can wait for the same payment or vozvrat: each is named once.
	const blockers = skippedBlockers(skipped).map(receiptLabel);
	return Array.from(byReason, ([reason, count]) => {
		const text = `${count} ta ${SKIP_REASON_LABELS[reason] ?? reason}`;
		return reason === 'not_approved' && blockers.length > 0 ? `${text} (${blockers.join(', ')})` : text;
	}).join(', ');
}
