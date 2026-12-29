import { useMemo } from 'react';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

const DELAY_MS = 350;

/** Waits until the form stops changing before its totals are asked for again. `payload` is null while it isn't ready. */
export function useDebouncedPayload<T extends object>(payload: T | null) {
	// Compared as text: the form builds a new object on every render.
	const current = JSON.stringify(payload);
	const settled = useDebouncedValue(current, DELAY_MS);
	const debounced = useMemo(() => JSON.parse(settled) as T | null, [settled]);
	return { payload: payload === null ? null : debounced, isWaiting: current !== settled };
}
