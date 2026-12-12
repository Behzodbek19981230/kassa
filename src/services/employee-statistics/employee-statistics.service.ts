import { apiClient } from '@/services/api/client';
import type {
	EmployeeStatisticsParams,
	EmployeeStatisticsResponse,
} from '@/services/employee-statistics/employee-statistics.types';

export const employeeStatisticsService = {
	get: async (params: EmployeeStatisticsParams) => {
		const { data } = await apiClient.get<EmployeeStatisticsResponse>('/order-account-history/employee-statistics/', {
			params,
		});
		return data;
	},
};
