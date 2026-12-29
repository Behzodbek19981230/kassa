import type { ListParams } from '@/services/api/types';

export interface Country {
	id: number;
	name: string;
	code?: string;
}

/** The country as nested in other records (`country_detail`). */
export interface CountryDetail {
	id: number;
	name: string;
	code: string;
}

export interface CountryPayload {
	name: string;
   code: string;
}

export type CountryListParams = ListParams;
