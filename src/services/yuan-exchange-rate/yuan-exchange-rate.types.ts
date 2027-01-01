import type { ListParams } from '@/services/api/types';

export interface YuanExchangeRateItem {
	id: number;
	/** Yuan per 1 dollar (6.63). Old records may hold dollars per 1 yuan: read it with `toDollarPerYuan` / `toYuanPerDollar`. */
	dollar_per_yuan: string | number;
	status: boolean;
	company: number;
}

export interface YuanExchangeRateListParams extends ListParams {
	company?: number;
}

export interface YuanExchangeRatePayload {
	/** Dollars per 1 yuan, less than 1, up to 8 decimals. */
	dollar_per_yuan: string | number;
	status: boolean;
	company: number;
}
