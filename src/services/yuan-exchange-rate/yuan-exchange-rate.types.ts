import type { ListParams } from '@/services/api/types';

export interface YuanExchangeRateItem {
	id: number;
	/** Dollars per 1 yuan (0.15082956). Old records may hold yuan per 1 dollar: read it with `toDollarPerYuan`. */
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
