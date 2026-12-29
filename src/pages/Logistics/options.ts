import type { ComboboxLoadParams, ComboboxLoadResult, ComboboxOption } from '@/components/ui';
import type { BadgeProps } from '@/components/ui/Badge';
import {
	createLogisticsWarehouseLoader,
	loadConsignorOptions,
	loadLogisticsCompanyOptions,
	logisticsWarehouseLabel,
} from '@/pages/TwoStageImport/options';
import { consignorService } from '@/services/consignor/consignor.service';
import type {
	CargoState,
	DebtPartyType,
	EntryBasis,
	ExpenseKind,
	ShortagePayer,
	TripState,
} from '@/services/logistics/logistics.types';
import { logisticsCompanyService } from '@/services/logistics-company/logistics-company.service';
import { logisticsWarehouseService } from '@/services/logistics-warehouse/logistics-warehouse.service';
import { skladTypeService } from '@/services/sklad-type/sklad-type.service';
import { warehouseService } from '@/services/warehouse/warehouse.service';
import type { Warehouse } from '@/services/warehouse/warehouse.types';

export { loadCountryOptions, loadOutsideConsignorOptions } from '@/pages/TwoStageImport/options';
export { createLogisticsWarehouseLoader, loadConsignorOptions, loadLogisticsCompanyOptions };

/** Filter fields are larger than form fields on desktop. The last class is for DatePicker, whose text is in an inner input. */
export const FILTER_FIELD_CLASS = 'lg:min-h-10! lg:text-sm lg:[&_input]:text-sm';

export const PAGE_SIZES = [25, 50, 100, 200];

type StateStyle = { label: string; variant: BadgeProps['variant'] };

export const CARGO_STATES: Record<CargoState, StateStyle> = {
	road: { label: "Skladga yo'lda", variant: 'warning' },
	stock: { label: 'Skladda', variant: 'primary' },
	to_uz: { label: "O'zbekistonga yo'lda", variant: 'warning' },
	partial: { label: 'Qisman kelgan', variant: 'primary' },
	waiting: { label: 'Kamomad aniqlanmoqda', variant: 'danger' },
	done: { label: 'Yakunlangan', variant: 'success' },
};

export const TRIP_STATES: Record<TripState, StateStyle> = {
	road: { label: "Yo'lda", variant: 'warning' },
	waiting: { label: 'Kamomad aniqlanmoqda', variant: 'danger' },
	done: { label: "Skladga qo'shilgan", variant: 'success' },
};

const toOptions = <K extends string>(record: Record<K, string>): ComboboxOption[] =>
	(Object.entries(record) as [K, string][]).map(([value, label]) => ({ value, label }));
const stateOptions = (states: Record<string, StateStyle>): ComboboxOption[] =>
	Object.entries(states).map(([value, { label }]) => ({ value, label }));

export const CARGO_STATE_OPTIONS = stateOptions(CARGO_STATES);
export const TRIP_STATE_OPTIONS = stateOptions(TRIP_STATES);

export const PAYER_OPTIONS = toOptions<ShortagePayer>({ consignor: 'Zavod', transport: 'Transport logistikasi' });

export const EXPENSE_KIND_OPTIONS = toOptions<Exclude<ExpenseKind, 'extra'>>({
	transport: 'Transport',
	customs: 'Rastamojka',
	other: 'Boshqa',
});

export const ENTRY_BASIS_OPTIONS = toOptions<EntryBasis>({
	count: 'Sanash',
	found: 'Topildi',
	surplus: "Ko'p yuborilgan",
	expense: "Xarajat qo'shildi",
});

export const DEBT_TYPE_LABELS: Record<DebtPartyType, string> = {
	consignor: "Jo'natuvchi",
	transport: 'Transport',
	customs: 'Rastamojka',
};
export const DEBT_TYPE_OPTIONS = toOptions(DEBT_TYPE_LABELS);

/** "Qaysi logistika" value for a cargo that skips the logistics warehouse. */
export const DIRECT = 'direct';

/** Logistics companies, with "straight to Uzbekistan" on top. */
export const loadRouteOptions = async (params: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
	const result = await loadLogisticsCompanyOptions(params);
	if (params.page > 1 || params.search) return result;
	return { ...result, options: [{ value: DIRECT, label: DIRECT_LABEL }, ...result.options] };
};
export const DIRECT_LABEL = "Skladsiz, to'g'ri O'zbekistonga";

export const loadTypeSkladOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
	const data = await skladTypeService.list({ search: search || undefined, page, limit: 20 });
	return {
		options: data.results.map((sklad) => ({ value: String(sklad.id), label: sklad.name })),
		hasMore: data.pagination.currentPage < data.pagination.lastPage,
	};
};

function productLabel(product: Warehouse) {
	const parts = [
		product.brand_detail?.name,
		product.product_category_detail?.name,
		product.size,
		product.type_detail?.name,
	];
	return `#${product.id} ${parts.filter((part) => part !== undefined && part !== null && part !== '').join(' | ')}`;
}

/** Our own product cards ("Bizdagi tovar"). */
export const loadWarehouseProductOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
	const data = await warehouseService.list({ search: search || undefined, page, limit: 30 });
	return {
		options: data.results.map((product) => ({ value: String(product.id), label: productLabel(product) })),
		hasMore: data.pagination.currentPage < data.pagination.lastPage,
	};
};

/** What a list can be filtered by: the options, and the name of one record known only by its id. */
export const FILTER_SOURCES = {
	consignor: { load: loadConsignorOptions, label: async (id: number) => (await consignorService.get(id)).name },
	company: { load: loadLogisticsCompanyOptions, label: async (id: number) => (await logisticsCompanyService.get(id)).name },
	warehouse: {
		load: createLogisticsWarehouseLoader(),
		label: async (id: number) => logisticsWarehouseLabel(await logisticsWarehouseService.get(id)),
	},
	typeSklad: { load: loadTypeSkladOptions, label: async (id: number) => (await skladTypeService.get(id)).name },
	product: { load: loadWarehouseProductOptions, label: async (id: number) => productLabel(await warehouseService.get(id)) },
};
