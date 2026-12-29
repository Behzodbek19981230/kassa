import { useLocation, useSearchParams } from 'react-router-dom';
import { PAGE_SIZES } from '@/pages/Logistics/options';

/**
 * Filters, page and page size of a list, kept in the URL so that "Orqaga" and a refresh bring back the same rows.
 * `prefix` tells apart the paging of a second list on the same page.
 */
export function useListParams({ defaultLimit = 50, prefix = '' } = {}) {
	const [searchParams, setSearchParams] = useSearchParams();
	const { state } = useLocation();
	const pageKey = `${prefix}page`;
	const limitKey = `${prefix}limit`;
	const limit = Number(searchParams.get(limitKey));

	/** Empty values leave the URL. The history entry is replaced: "back" leaves the page, not the last filter. */
	function patch(values: Record<string, string>) {
		const next = new URLSearchParams(searchParams);
		for (const [key, value] of Object.entries(values)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		setSearchParams(next, { replace: true, state });
	}

	return {
		page: Math.max(1, Math.floor(Number(searchParams.get(pageKey))) || 1),
		limit: PAGE_SIZES.includes(limit) ? limit : defaultLimit,
		setPage: (page: number) => patch({ [pageKey]: page > 1 ? String(page) : '' }),
		setLimit: (value: number) => patch({ [limitKey]: value === defaultLimit ? '' : String(value), [pageKey]: '' }),
		get: (key: string) => searchParams.get(key) ?? '',
		/** Changes filters and starts over from the first page. */
		set: (values: Record<string, string>) => patch({ ...values, [pageKey]: '' }),
	};
}

/** Combobox or URL value -> id for the API. */
export const toId = (value: string) => Number(value) || undefined;
