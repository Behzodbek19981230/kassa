import type { ComboboxOption } from '@/components/ui';
import type { BadgeProps } from '@/components/ui/Badge';
import { formatNumber } from '@/lib/number';
import type { CheckModelState, CheckReason, StockCheckStatus } from '@/services/stock-check/stock-check.types';

export const CHECK_LIST_PATH = '/stock-check';
export const checkPath = (id: number) => `/stock-check/${id}`;
export const modelPath = (id: number, brand: number) => `/stock-check/${id}/models/${brand}`;

type StateStyle = { label: string; variant: BadgeProps['variant'] };

export const CHECK_STATUSES: Record<StockCheckStatus, StateStyle> = {
	open: { label: 'Sanalmoqda', variant: 'warning' },
	closed: { label: 'Tugagan', variant: 'success' },
};

export const MODEL_STATES: Record<CheckModelState, StateStyle> = {
	new: { label: 'Sanalmagan', variant: 'default' },
	counting: { label: 'Sanalmoqda', variant: 'warning' },
	finished: { label: 'Tugagan', variant: 'success' },
};

const toOptions = (states: Record<string, StateStyle>): ComboboxOption[] =>
	Object.entries(states).map(([value, { label }]) => ({ value, label }));

export const CHECK_STATUS_OPTIONS = toOptions(CHECK_STATUSES);
export const MODEL_STATE_OPTIONS = toOptions(MODEL_STATES);

type ReasonOption = { value: CheckReason; label: string };
const PLATFORM_ERROR: ReasonOption = { value: 'error', label: 'Platformada xato kiritilgan' };
/** Reasons to choose from when fewer pieces were counted than there should be. */
export const SHORTAGE_REASONS: ReasonOption[] = [
	{ value: 'lost', label: "Skladda yo'q (kamomad)" },
	{ value: 'broken', label: 'Siniq, yaroqsiz' },
	PLATFORM_ERROR,
];
/** The same when there are more. */
export const SURPLUS_REASONS: ReasonOption[] = [{ value: 'extra', label: 'Ortiqcha topildi' }, PLATFORM_ERROR];

/** Someone has to answer for the shortage with these reasons. */
export const needsShares = (reason: CheckReason | '') => reason === 'lost' || reason === 'broken';

export const FIRM_LABEL = 'Firma zarari';

/** "−1 250.00 $". */
export function formatSum(value: number | string | null | undefined) {
	const sum = Number(value ?? 0);
	return `${sum < 0 ? '−' : ''}${formatNumber(Math.abs(sum), 2)} $`;
}
