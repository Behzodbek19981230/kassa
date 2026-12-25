import type { BadgeProps } from '@/components/ui/Badge';
import { formatUzPhone } from '@/lib/phone';
import type { BrokenClaimReplyState, BrokenClaimStatus } from '@/services/broken-claim/broken-claim.types';

export const STATUS_LABEL: Record<BrokenClaimStatus, string> = {
	new: 'Yangi',
	accepted: 'Qabul qilindi',
	ready: 'Tayyor',
	taken: 'Mijoz olib ketdi',
	rejected: 'Otkaz qilindi',
};

export const STATUS_VARIANT: Record<BrokenClaimStatus, BadgeProps['variant']> = {
	new: 'primary',
	accepted: 'warning',
	ready: 'success',
	taken: 'info',
	rejected: 'danger',
};

export const REPLY_STATE_CLASS: Record<BrokenClaimReplyState, string> = {
	sent: 'text-ca-green',
	failed: 'text-ca-red',
	queued: 'text-ca-text',
	deleting: 'text-ca-text',
	deleted: 'text-ca-text',
	cancelled: 'text-ca-text',
};

/** "998901234567" -> "+998 90 123 45 67"; a foreign number is shown as it is. */
export function formatClientPhone(phone: string) {
	return /^\+?998\d{9}$/.test(phone) ? formatUzPhone(phone) : phone;
}
