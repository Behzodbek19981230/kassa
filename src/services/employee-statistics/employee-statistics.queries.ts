import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { employeeStatisticsService } from '@/services/employee-statistics/employee-statistics.service';
import type { EmployeeStatisticsParams } from '@/services/employee-statistics/employee-statistics.types';

/** `null` until "Qidirish" is pressed. A 4xx answer is final, so it is not retried. */
export function useEmployeeStatisticsQuery(params: EmployeeStatisticsParams | null) {
	return useQuery({
		queryKey: ['employee-statistics', params],
		queryFn: () => employeeStatisticsService.get(params!),
		enabled: params !== null,
		retry: (failureCount, error) => {
			const status = isAxiosError(error) ? error.response?.status : undefined;
			if (status && status >= 400 && status < 500) return false;
			return failureCount < 1;
		},
	});
}
