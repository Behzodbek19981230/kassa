import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { logisticsCompanyService } from '@/services/logistics-company/logistics-company.service';
import type { DocumentExpense } from '@/services/logistics/logistics.types';

const NO_IDS: Record<string, number> = {};

/**
 * Ids of the companies of saved expenses, by name. The guide only promises `logistics_company_name` on an expense, so
 * when the id isn't there the company is looked up by its exact name; one that isn't found is left out.
 */
export function useExpenseCompanyIds(expenses: DocumentExpense[] | undefined) {
	const names = useMemo(() => {
		const missing = (expenses ?? []).filter((e) => e.kind !== 'extra' && !e.logistics_company && e.logistics_company_name);
		return [...new Set(missing.map((e) => e.logistics_company_name as string))].sort();
	}, [expenses]);
	const query = useQuery({
		queryKey: ['logistics-company', 'by-name', names],
		queryFn: async () => {
			const found = await Promise.all(
				names.map(async (name) => {
					const data = await logisticsCompanyService.list({ search: name, limit: 100 });
					return [name, data.results.find((company) => company.name === name)?.id] as const;
				}),
			);
			return Object.fromEntries(found.filter(([, id]) => id !== undefined)) as Record<string, number>;
		},
		enabled: names.length > 0,
	});
	return { ids: query.data ?? NO_IDS, isLoading: query.isLoading };
}
