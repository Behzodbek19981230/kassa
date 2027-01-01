import type { ComboboxLoadParams, ComboboxLoadResult, ComboboxOption } from '@/components/ui';
import type { BadgeProps } from '@/components/ui/Badge';
import {
	createLogisticsWarehouseLoader,
	loadConsignorOptions,
	loadCountryOptions,
	loadLogisticsCompanyOptions,
	logisticsWarehouseLabel,
} from '@/pages/TwoStageImport/options';
import { brandSizeTypeService } from '@/services/brand-size-type/brand-size-type.service';
import { consignorService } from '@/services/consignor/consignor.service';
import { countryService } from '@/services/country/country.service';
import type {
	CargoState,
	DebtBalance,
	DebtPartyGroup,
	DebtPartyType,
	EntryBasis,
	ExpenseKind,
	PaymentKassaType,
	ShortagePayer,
	TripState,
} from '@/services/logistics/logistics.types';
import { logisticsCompanyService } from '@/services/logistics-company/logistics-company.service';
import { logisticsWarehouseService } from '@/services/logistics-warehouse/logistics-warehouse.service';
import { skladTypeService } from '@/services/sklad-type/sklad-type.service';
import { warehouseService } from '@/services/warehouse/warehouse.service';
import type { Warehouse } from '@/services/warehouse/warehouse.types';

export { loadOutsideConsignorOptions } from '@/pages/TwoStageImport/options';
export { loadCountryOptions };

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
	review: { label: 'Tasdiq kutmoqda', variant: 'primary' },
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
	expense: "Xarajat o'zgardi",
});

export const DEBT_TYPE_LABELS: Record<DebtPartyType, string> = {
	consignor: "Jo'natuvchi",
	transport: 'Transport',
	customs: 'Rastamojka',
};
/** "Turi" of a logistics company's debt. */
export const COMPANY_DEBT_TYPE_OPTIONS = toOptions<Exclude<DebtPartyType, 'consignor'>>({
	transport: DEBT_TYPE_LABELS.transport,
	customs: DEBT_TYPE_LABELS.customs,
});

export const DEBT_BALANCE_OPTIONS = toOptions<DebtBalance>({
	debt: 'Qarzimiz bor',
	credit: 'Bizga qarz',
	closed: 'Yopilgan',
});

export const DEBT_GROUP_LABELS: Record<DebtPartyGroup, string> = {
	consignor: "Yuk jo'natuvchi",
	logistics_company: 'Logistika firmasi',
};
export const DEBT_GROUP_OPTIONS = toOptions(DEBT_GROUP_LABELS);

export const NO_KASSA_LABEL = 'Kassadan emas';
export const PAYMENT_KASSA_LABELS: Record<PaymentKassaType, string> = { 1: "Do'kon", 2: 'Sklad', 3: 'Dastavka' };
export const PAYMENT_KASSA_OPTIONS = toOptions(PAYMENT_KASSA_LABELS as Record<string, string>);

// ---------- Pickers of the document forms ----------

type Loader = (params: ComboboxLoadParams) => Promise<ComboboxLoadResult>;

/** The backend's largest page. */
const ALL = 1000;

const matches = (label: string, search: string) => label.toLowerCase().includes(search.trim().toLowerCase());

/**
 * Keeps the saved value of an edited document in the list: the record may have been deleted since, or no longer match
 * the filter, and the user must still be able to pick it back.
 */
export function withSavedOption(load: Loader, saved?: ComboboxOption): Loader {
	if (!saved?.value) return load;
	return async (params) => {
		const { options, hasMore } = await load(params);
		const others = options.filter((option) => option.value !== saved.value);
		const showSaved = params.page === 1 && matches(saved.label, params.search);
		return { options: showSaved ? [saved, ...others] : others, hasMore };
	};
}

/** Companies that aren't deleted: transport, customs. */
export const loadActiveCompanyOptions: Loader = async ({ search, page }) => {
	const data = await logisticsCompanyService.list({ search: search || undefined, page, limit: 20, is_active: true });
	return {
		options: data.results.map((company) => ({ value: String(company.id), label: company.name })),
		hasMore: data.pagination.currentPage < data.pagination.lastPage,
	};
};

/** "Qaysi logistika": companies that have a warehouse to unload at, neither of them deleted. */
export const loadCompanyWithWarehouseOptions: Loader = async ({ search }) => {
	const [companies, warehouses] = await Promise.all([
		logisticsCompanyService.list({ is_active: true, limit: ALL }),
		logisticsWarehouseService.list({ is_active: true, limit: ALL }),
	]);
	const withWarehouse = new Set(warehouses.results.map((warehouse) => warehouse.logistics_company));
	return {
		options: companies.results
			.filter((company) => withWarehouse.has(company.id) && matches(company.name, search))
			.map((company) => ({ value: String(company.id), label: company.name })),
		hasMore: false,
	};
};

export const createActiveWarehouseLoader =
	(company?: number): Loader =>
	async ({ search, page }) => {
		const data = await logisticsWarehouseService.list({
			search: search || undefined,
			page,
			limit: 20,
			logistics_company: company,
			is_active: true,
		});
		return {
			options: data.results.map((warehouse) => ({
				value: String(warehouse.id),
				label: logisticsWarehouseLabel(warehouse),
			})),
			hasMore: data.pagination.currentPage < data.pagination.lastPage,
		};
	};

export const createConsignorLoader =
	(country?: number): Loader =>
	async ({ search, page }) => {
		const data = await consignorService.list({ search: search || undefined, page, limit: 20, country });
		return {
			options: data.results.map((consignor) => ({ value: String(consignor.id), label: consignor.name })),
			hasMore: data.pagination.currentPage < data.pagination.lastPage,
		};
	};

/** "Qaysi logistika" value for a cargo that skips the logistics warehouse. */
export const DIRECT = 'direct';

/** The companies to unload at, with "straight to Uzbekistan" on top. */
export const loadRouteOptions: Loader = async (params) => {
	const result = await loadCompanyWithWarehouseOptions(params);
	if (params.search) return result;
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

/** Types a logistics product may have: only those with "Xitoy import" on. */
export const loadProductTypeOptions: Loader = async ({ search }) => {
	const data = await brandSizeTypeService.list({ is_xitoy_import: true, limit: ALL });
	return {
		options: data.results
			.filter((type) => matches(type.name, search))
			.map((type) => ({ value: String(type.id), label: type.name })),
		hasMore: false,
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

/** Lower case, without punctuation: "BBB003" finds "BBB-003". */
const searchable = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '');

/** Every typed word must be somewhere in the label, in any order. */
function matchesWords(label: string, search: string) {
	const text = searchable(label);
	return searchable(search)
		.split(/\s+/)
		.every((word) => text.includes(word));
}

const PRODUCTS_CACHE_MS = 60_000;

/** `/warehouse/` ignores `search`, so a search loads all the cards (kept for a minute) and filters them here. */
const createProductLoader = (isXitoyImport?: boolean, archived?: 'all'): Loader => {
	const toOption = (product: Warehouse) => ({ value: String(product.id), label: productLabel(product) });
	let cache: { loadedAt: number; options: Promise<ComboboxOption[]> } | undefined;

	async function fetchAll() {
		const options: ComboboxOption[] = [];
		for (let page = 1, lastPage = 1; page <= lastPage; page += 1) {
			const data = await warehouseService.list({ page, limit: ALL, is_xitoy_import: isXitoyImport, archived });
			options.push(...data.results.map(toOption));
			lastPage = data.pagination.lastPage;
		}
		return options;
	}

	function loadAll() {
		if (cache && Date.now() - cache.loadedAt < PRODUCTS_CACHE_MS) return cache.options;
		const entry = { loadedAt: Date.now(), options: fetchAll() };
		cache = entry;
		// A failed load is not kept, so the next search tries again.
		entry.options.catch(() => {
			if (cache === entry) cache = undefined;
		});
		return entry.options;
	}

	return async ({ search, page }) => {
		if (search.trim()) {
			const options = await loadAll();
			return { options: options.filter((option) => matchesWords(option.label, search)), hasMore: false };
		}
		const data = await warehouseService.list({ page, limit: 30, is_xitoy_import: isXitoyImport, archived });
		return {
			options: data.results.map(toOption),
			hasMore: data.pagination.currentPage < data.pagination.lastPage,
		};
	};
};

/** Our own product cards ("Bizdagi tovar"), for filtering. */
export const loadWarehouseProductOptions = createProductLoader(undefined, 'all');
/** The cards a logistics product may be linked to. */
export const loadLinkableProductOptions = createProductLoader(true);

/**
 * What a list can be filtered by, deleted companies and warehouses included, since old documents have them: the options, and the name of one record known only by its id.
 */
export const FILTER_SOURCES = {
	country: { load: loadCountryOptions, label: async (id: number) => (await countryService.get(id)).name },
	consignor: { load: loadConsignorOptions, label: async (id: number) => (await consignorService.get(id)).name },
	company: { load: loadLogisticsCompanyOptions, label: async (id: number) => (await logisticsCompanyService.get(id)).name },
	warehouse: {
		load: createLogisticsWarehouseLoader(),
		label: async (id: number) => logisticsWarehouseLabel(await logisticsWarehouseService.get(id)),
	},
	typeSklad: { load: loadTypeSkladOptions, label: async (id: number) => (await skladTypeService.get(id)).name },
	product: { load: loadWarehouseProductOptions, label: async (id: number) => productLabel(await warehouseService.get(id)) },
};
