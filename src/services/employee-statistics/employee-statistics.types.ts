/** `all`: orders the employee wrote (`created_by`); `assigned`: orders of clients now assigned to them (`client.worker_user`). */
export type EmployeeStatisticsScope = 'all' | 'assigned';

export interface EmployeeStatisticsParams {
	employee: number;
	scope: EmployeeStatisticsScope;
	/** `YYYY-MM-DD` */
	start_date: string;
	/** `YYYY-MM-DD`, inclusive. At most 366 days after `start_date`. */
	end_date: string;
}

/** Money fields arrive as strings with 2 decimals: "84620.50". `paid_total` is in dollars, card / transfer / so'm in so'm. */
interface PaidTotals {
	count: number;
	client_count: number;
	/** Taken from the stored dollar total of each record; never recompute it from the payment types (rate, change). */
	paid_total: string;
	paid_dollar: string;
	paid_card: string;
	paid_transfer: string;
	paid_som: string;
}

export interface EmployeeStatisticsOrders extends PaidTotals {
	total_sum: string;
	/** Profit in dollars, from confirmed orders only. May be negative. */
	profit_total: string;
}

export type EmployeeStatisticsDebts = PaidTotals;

export interface EmployeeStatisticsResponse {
	filters: {
		employee: { id: number; name: string };
		scope: EmployeeStatisticsScope;
		start_date: string;
		end_date: string;
	};
	orders: EmployeeStatisticsOrders;
	debts: EmployeeStatisticsDebts;
}
