import { useQuery } from '@tanstack/react-query';
import { logisticsCompanyService } from '@/services/logistics-company/logistics-company.service';
import type { DocumentExpense } from '@/services/logistics/logistics.types';

/**
 * Id of the customs company of a saved document. The guide only promises `logistics_company_name` on an expense, so when
 * the id isn't there the company is looked up by its exact name.
 */
export function useCustomsCompanyId(expenses: DocumentExpense[] | undefined) {
	const customs = expenses?.find((e) => e.kind === 'customs' && !e.is_added);
	const name = customs && !customs.logistics_company ? customs.logistics_company_name : null;
	const query = useQuery({
		queryKey: ['logistics-company', 'by-name', name],
		queryFn: async () => {
			const data = await logisticsCompanyService.list({ search: name as string, limit: 100 });
			return data.results.find((company) => company.name === name)?.id ?? null;
		},
		enabled: Boolean(name),
	});
	return { id: customs?.logistics_company ?? query.data ?? null, isLoading: query.isLoading };
}
