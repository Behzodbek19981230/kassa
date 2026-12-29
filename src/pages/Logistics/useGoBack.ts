import { type NavigateOptions, useLocation, useNavigate } from 'react-router-dom';

export const CARGO_LIST_PATH = '/logistics/history';
export const TRIP_LIST_PATH = '/logistics/history?tab=trips';
export const ENTRIES_PATH = '/logistics/entries';

/** Back to where the user came from, or to `fallback` when the page was opened by a direct link. */
export function useGoBack(fallback: string) {
	const navigate = useNavigate();
	return () => {
		// `idx` is React Router's own position in this tab's history.
		const { idx } = (window.history.state ?? {}) as { idx?: number };
		if (idx && idx > 0) navigate(-1);
		else navigate(fallback, { replace: true });
	};
}

/** Navigation state for a page opened from `path`; read by `useCameFrom`. */
export const openedFrom = (path: string): NavigateOptions => ({ state: { from: path } });

export function useCameFrom() {
	const { state } = useLocation();
	return (state as { from?: string } | null)?.from;
}

/**
 * Leaves a form or a count after saving, so that "Orqaga" doesn't open it again. If it was opened from `path` itself,
 * steps back to it; replacing would put the same page in the history twice.
 */
export function useLeaveTo() {
	const navigate = useNavigate();
	const from = useCameFrom();
	return (path: string) => (from === path ? navigate(-1) : navigate(path, { replace: true }));
}
