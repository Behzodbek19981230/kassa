import type { ListParams } from '@/services/api/types';
import type { CountryDetail } from '@/services/country/country.types';

export interface LogisticsWarehouse {
	id: number;
	name: string;
	country?: number | null;
	country_name?: string | null;
	/** The `*_detail` fields are only in the list and the detail, not in the answer to a save. */
	country_detail?: CountryDetail | null;
	/** Our own company the record belongs to. */
	company?: number | null;
	logistics_company?: number | null;
	logistics_company_name?: string | null;
	logistics_company_detail?: { id: number; name: string; phone: string | null; contact_person: string | null } | null;
	phone?: string | null;
	address?: string | null;
	contact_person?: string | null;
	/** `false`: deleted, but kept because old documents use it. */
	is_active?: boolean;
}

export interface LogisticsWarehousePayload {
	name: string;
	country: number;
	company: number;
	logistics_company: number;
	phone: string;
	address: string;
	contact_person?: string;
	is_active: boolean;
}

export interface LogisticsWarehouseListParams extends ListParams {
	country?: number;
	/** Only the warehouses of this logistics company. */
	logistics_company?: number;
	/** Deleted warehouses come too unless this is `true`. */
	is_active?: boolean;
}
