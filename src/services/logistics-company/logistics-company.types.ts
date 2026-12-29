import type { ListParams } from '@/services/api/types';
import type { CountryDetail } from '@/services/country/country.types';

/** A logistics, transport or customs company: one list, without a type. */
export interface LogisticsCompany {
	id: number;
	/** Our own company the record belongs to. */
	company?: number;
	name: string;
	country?: number | null;
	/** Only in the list and the detail, not in the answer to a save. */
	country_detail?: CountryDetail | null;
	country_name?: string | null;
	phone?: string | null;
	address?: string | null;
	contact_person?: string | null;
	invoice_number?: string | null;
	/** `false`: deleted, but kept because old documents use it. */
	is_active?: boolean;
}

export interface LogisticsCompanyPayload {
	name: string;
	country: number;
	phone: string;
	address: string;
	contact_person: string;
	invoice_number?: string;
	is_active?: boolean;
}

export interface LogisticsCompanyListParams extends ListParams {
	country?: number;
	/** Deleted companies come too unless this is `true`. */
	is_active?: boolean;
}
