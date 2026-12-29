import { useMemo, useState } from 'react';
import { FaPlus, FaTimes } from 'react-icons/fa';
import {
	Button,
	Combobox,
	DatePicker,
	FormField,
	Input,
	Panel,
	PriceInput,
	FixedTable,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { todayTashkent } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { generateId } from '@/lib/utils';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import CalculationPanel from '@/pages/Logistics/components/CalculationPanel';
import { AmountInput } from '@/pages/Logistics/components/DualAmountInput';
import ExpenseFields, {
	EMPTY_EXPENSES,
	expenseError,
	expensePayload,
	savedExpenses,
} from '@/pages/Logistics/components/ExpenseFields';
import ProductFormModal from '@/pages/Logistics/components/ProductFormModal';
import { Pair, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import {
	amountNumber,
	amountPayload,
	type DualAmount,
	EMPTY_AMOUNT,
	formatCount,
	formatSize,
	formatYuanRate,
	savedAmount,
	toDollarPerYuan,
	volumeM3,
} from '@/pages/Logistics/money';
import {
	createActiveWarehouseLoader,
	createConsignorLoader,
	DIRECT,
	DIRECT_LABEL,
	loadCountryOptions,
	loadRouteOptions,
	loadTypeSkladOptions,
	withSavedOption,
} from '@/pages/Logistics/options';
import { useDebouncedPayload } from '@/pages/Logistics/useCalculation';
import { CARGO_LIST_PATH, useLeaveTo } from '@/pages/Logistics/useGoBack';
import { useConsignorCountQuery } from '@/services/consignor/consignor.queries';
import { useCargoCalculateQuery, useConsignorProductsQuery, useSaveCargoMutation } from '@/services/logistics/logistics.queries';
import type { CargoDetail, CargoItemPayload } from '@/services/logistics/logistics.types';

/** #, tovar, soni, narxi ¥, narxi $, o'lchami, kg, hajm, summa, bizdagi tovar, amal */
const COLUMN_WIDTHS = [34, 200, 110, 115, 110, 140, 85, 85, 115, 120, 84];

interface Row {
	key: string;
	product: string;
	/** Shown until the consignor's products are loaded. */
	label: string;
	quantity: string;
	price: DualAmount;
}

const emptyRow = (): Row => ({ key: generateId(), product: '', label: '', quantity: '', price: EMPTY_AMOUNT });

const isComplete = (row: Row) => Boolean(row.product) && Number(row.quantity) > 0 && amountNumber(row.price) > 0;

const toItemPayload = (row: Row): CargoItemPayload => ({
	product: Number(row.product),
	quantity: Number(row.quantity),
	...amountPayload('price', row.price),
});

function initialValues(cargo?: CargoDetail) {
	const isDirect = cargo !== undefined && !cargo.logistics_warehouse;
	return {
		date: cargo?.date ?? todayTashkent(),
		country: cargo ? String(cargo.country) : '',
		countryName: cargo?.country_name ?? '',
		consignor: cargo ? String(cargo.consignor) : '',
		consignorName: cargo?.consignor_name ?? '',
		route: isDirect ? DIRECT : String(cargo?.logistics_company ?? ''),
		routeName: isDirect ? DIRECT_LABEL : (cargo?.logistics_company_name ?? ''),
		warehouse: String(cargo?.logistics_warehouse ?? ''),
		warehouseName: cargo?.logistics_warehouse_name ?? '',
		typeSklad: String(cargo?.type_sklad ?? ''),
		typeSkladName: cargo?.type_sklad_name ?? '',
		driverPhone: cargo?.driver_phone ?? '',
		truckNumber: cargo?.truck_number ?? '',
		note: cargo?.note ?? '',
	};
}

interface CargoFormProps {
	cargo?: CargoDetail;
	customsCompanyId?: number | null;
}

export default function CargoForm({ cargo, customsCompanyId }: CargoFormProps) {
	const leaveTo = useLeaveTo();
	const { notify } = useNotification();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const saveMutation = useSaveCargoMutation();
	const [requestKey] = useState(generateId);
	// A saved cargo keeps its own rate, whatever today's is.
	const rate = toDollarPerYuan(cargo?.rate ?? yuanExchangeRate?.dollar_per_yuan);

	const [values, setValues] = useState(() => initialValues(cargo));
	const [expenses, setExpenses] = useState(() => {
		if (!cargo) return EMPTY_EXPENSES;
		const saved = savedExpenses(cargo);
		return customsCompanyId ? { ...saved, customsCompany: String(customsCompanyId) } : saved;
	});
	const [rows, setRows] = useState<Row[]>(() =>
		cargo
			? cargo.items.map((item) => ({
					key: String(item.id),
					product: String(item.product),
					label: `${item.code}, ${item.name}`,
					quantity: String(Number(item.quantity)),
					price: savedAmount(item.price_yuan, item.price_dollar),
				}))
			: [emptyRow()],
	);
	const [addingProduct, setAddingProduct] = useState(false);
	/** From here on the first thing still missing is shown, and goes away as it is filled in. */
	const [attempted, setAttempted] = useState(false);
	const [saveError, setSaveError] = useState('');

	const set = (patch: Partial<typeof values>) => setValues((prev) => ({ ...prev, ...patch }));
	const setRow = (key: string, patch: Partial<Row>) =>
		setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));

	const addRowAfter = (key: string) =>
		setRows((prev) => prev.flatMap((row) => (row.key === key ? [row, emptyRow()] : [row])));
	/** The last row is emptied, not removed: rows are added from a row's own button. */
	const removeRow = (key: string) =>
		setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : [emptyRow()]));

	const consignorId = values.consignor ? Number(values.consignor) : undefined;
	const { data: products, isLoading: isProductsLoading } = useConsignorProductsQuery(consignorId);
	const productById = useMemo(() => new Map((products ?? []).map((p) => [String(p.id), p])), [products]);
	// One array for every row: a cargo can have hundreds of them.
	const productOptions = useMemo(
		() => (products ?? []).map((p) => ({ value: String(p.id), label: `${p.code}, ${p.name}` })),
		[products],
	);
	const isDirect = values.route === DIRECT;
	// What the cargo being edited was saved with; it may be deleted, or have no country, by now.
	const [saved] = useState(values);
	const loadRoutes = useMemo(
		() =>
			saved.route === DIRECT
				? loadRouteOptions
				: withSavedOption(loadRouteOptions, { value: saved.route, label: saved.routeName }),
		[saved],
	);
	const loadWarehouses = useMemo(
		() =>
			withSavedOption(
				createActiveWarehouseLoader(isDirect ? undefined : Number(values.route) || undefined),
				values.route === saved.route ? { value: saved.warehouse, label: saved.warehouseName } : undefined,
			),
		[isDirect, values.route, saved],
	);
	const countryId = Number(values.country) || undefined;
	const loadConsignors = useMemo(
		() =>
			withSavedOption(
				createConsignorLoader(countryId),
				values.country === saved.country ? { value: saved.consignor, label: saved.consignorName } : undefined,
			),
		[countryId, values.country, saved],
	);
	const { data: consignorCount } = useConsignorCountQuery(countryId);

	const completeRows = rows.filter(isComplete);
	const calculation = useDebouncedPayload(
		consignorId !== undefined && completeRows.length > 0
			? {
					...(cargo && { cargo: cargo.id }),
					consignor: consignorId,
					items: completeRows.map(toItemPayload),
					...expensePayload(expenses),
				}
			: null,
	);
	const calculateQuery = useCargoCalculateQuery(calculation.payload);
	const calculated = calculateQuery.isError ? undefined : calculateQuery.data;
	const sumByProduct = new Map((calculated?.items ?? []).map((item) => [String(item.product), item]));

	function changeCountry(country: string, countryName: string) {
		if (country === values.country) return;
		// Consignors belong to a country, and codes to a consignor.
		set({ country, countryName, consignor: '', consignorName: '' });
		setRows([emptyRow()]);
	}

	function changeConsignor(consignor: string, consignorName: string) {
		if (consignor === values.consignor) return;
		set({ consignor, consignorName });
		// Codes belong to one consignor.
		setRows((prev) => prev.map((row) => ({ ...row, product: '', label: '' })));
	}

	function validate(): string {
		if (!values.country) return 'Davlatni tanlang';
		if (!values.consignor) return "Jo'natuvchini tanlang";
		if (!values.date) return 'Sanani tanlang';
		if (!values.route) return 'Qaysi logistikaga tushirilishini tanlang';
		if (isDirect && !values.typeSklad) return 'Bizning skladni tanlang';
		if (!isDirect && !values.warehouse) return 'Logistikaning qaysi skladiga tushirilishini tanlang';
		if (!values.truckNumber.trim()) return 'Fura raqamini kiriting';
		const incomplete = rows.findIndex((row) => !isComplete(row));
		if (incomplete >= 0) return `${incomplete + 1}-qator to'liq emas: tovar, soni va narx kerak`;
		if (new Set(rows.map((row) => row.product)).size < rows.length) return 'Bitta kod ikki marta kiritilgan';
		return expenseError(expenses);
	}

	async function handleSubmit() {
		setAttempted(true);
		setSaveError('');
		if (validate()) return;
		try {
			const saved = await saveMutation.mutateAsync({
				id: cargo?.id,
				payload: {
					...(!cargo && { request_key: requestKey }),
					date: values.date,
					country: Number(values.country),
					consignor: Number(values.consignor),
					logistics_warehouse: isDirect ? null : Number(values.warehouse),
					...(isDirect && { type_sklad: Number(values.typeSklad), driver_phone: values.driverPhone.trim() }),
					truck_number: values.truckNumber.trim(),
					note: values.note.trim(),
					items: rows.map(toItemPayload),
					...expensePayload(expenses),
				},
			});
			notify({ title: `Yuk saqlandi: ${saved.number}` });
			leaveTo(`/logistics/history/cargos/${saved.id}`);
		} catch (err) {
			setSaveError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<>
			<Panel
				title={<BackTitle fallback={CARGO_LIST_PATH}>{cargo ? `Yukni tahrirlash: ${cargo.number}` : 'Yangi yuk'}</BackTitle>}
				actions={<span className='text-xs'>{formatYuanRate(rate) || 'Yuan kursi belgilanmagan'}</span>}
			>
				<div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
					<FormField label='Davlat' required horizontal={false} className='mb-0'>
						<Combobox
							value={values.country}
							selectedLabel={values.countryName}
							onChange={(country, option) => changeCountry(country, option?.label ?? '')}
							loadOptions={loadCountryOptions}
						/>
					</FormField>
					<FormField label="Jo'natuvchi" required horizontal={false} className='mb-0'>
						<Combobox
							key={values.country}
							value={values.consignor}
							selectedLabel={values.consignorName}
							onChange={(id, option) => changeConsignor(id, option?.label ?? '')}
							loadOptions={loadConsignors}
							placeholder={values.country ? undefined : 'Avval davlatni tanlang'}
							emptyText={consignorCount === 0 ? "Bu davlatda jo'natuvchi yo'q" : undefined}
							disabled={!values.country}
						/>
					</FormField>
					<FormField label='Sana' required horizontal={false} className='mb-0'>
						<DatePicker value={values.date} onChange={(date) => set({ date })} />
					</FormField>
					<FormField label='Fura raqami' required htmlFor='cargo-truck' horizontal={false} className='mb-0'>
						<Input
							id='cargo-truck'
							value={values.truckNumber}
							onChange={(e) => set({ truckNumber: e.target.value })}
						/>
					</FormField>
					<FormField label='Qaysi logistika' required horizontal={false} className='mb-0'>
						<Combobox
							value={values.route}
							selectedLabel={values.routeName}
							onChange={(route, option) =>
								set({ route, routeName: option?.label ?? '', warehouse: '', warehouseName: '' })
							}
							loadOptions={loadRoutes}
						/>
					</FormField>
					{isDirect ? (
						<>
							<FormField label='Bizning sklad' required horizontal={false} className='mb-0'>
								<Combobox
									key='type-sklad'
									value={values.typeSklad}
									selectedLabel={values.typeSkladName}
									onChange={(typeSklad, option) => set({ typeSklad, typeSkladName: option?.label ?? '' })}
									loadOptions={loadTypeSkladOptions}
								/>
							</FormField>
							<FormField label='Haydovchi telefoni' htmlFor='cargo-phone' horizontal={false} className='mb-0'>
								<Input
									id='cargo-phone'
									type='tel'
									value={values.driverPhone}
									onChange={(e) => set({ driverPhone: e.target.value })}
								/>
							</FormField>
						</>
					) : (
						<FormField label='Qaysi skladiga tushiriladi' required horizontal={false} className='mb-0'>
							<Combobox
								key={values.route}
								value={values.warehouse}
								selectedLabel={values.warehouseName}
								onChange={(warehouse, option) => set({ warehouse, warehouseName: option?.label ?? '' })}
								loadOptions={loadWarehouses}
								disabled={!values.route}
							/>
						</FormField>
					)}
					<FormField label='Izoh' htmlFor='cargo-note' horizontal={false} className='mb-0'>
						<Input id='cargo-note' value={values.note} onChange={(e) => set({ note: e.target.value })} />
					</FormField>
				</div>
			</Panel>

			<Panel
				title='Tovarlar'
				actions={
					<Button
						type='button'
						variant='white'
						size='sm'
						disabled={!values.consignor}
						onClick={() => setAddingProduct(true)}
					>
						<FaPlus className='mr-1.5' /> Yangi tovar
					</Button>
				}
			>
				<div className='overflow-x-auto'>
					<FixedTable widths={COLUMN_WIDTHS}>
						<TableHeader>
							<TableRow>
								<Th>#</Th>
								<Th>Logistika tovari</Th>
								<Th num>Soni</Th>
								<Th num>Narxi, ¥</Th>
								<Th num>Narxi, $</Th>
								<Th>Eni × bo'yi × bal., sm</Th>
								<Th num>Kg</Th>
								<Th num>Hajm, m³</Th>
								<Th num>Summa</Th>
								<Th>Bizdagi tovar</Th>
								<Th />
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((row, index) => {
								const product = productById.get(row.product);
								const position = `${index + 1}-qator`;
								return (
									<TableRow key={row.key}>
										<Td>{index + 1}</Td>
										<Td>
											<Combobox
												value={row.product}
												selectedLabel={product ? `${product.code}, ${product.name}` : row.label}
												onChange={(value, option) => setRow(row.key, { product: value, label: option?.label ?? '' })}
												options={productOptions}
												placeholder={values.consignor ? 'Kodni tanlang' : "Avval jo'natuvchini tanlang"}
												emptyText={isProductsLoading ? 'Yuklanmoqda...' : 'Hech narsa topilmadi'}
												disabled={!values.consignor}
											/>
										</Td>
										<Td>
											<PriceInput
												aria-label={`Soni, ${position}`}
												className='text-right'
												decimals={0}
												value={row.quantity}
												onChange={(quantity) => setRow(row.key, { quantity: quantity.replace('.', '') })}
											/>
										</Td>
										{(['yuan', 'dollar'] as const).map((currency) => (
											<Td key={currency}>
												<AmountInput
													currency={currency}
													label={`Narxi ${currency === 'yuan' ? 'yuanda' : 'dollarda'}, ${position}`}
													className='text-right'
													amount={row.price}
													onChange={(price) => setRow(row.key, { price })}
													rate={rate}
												/>
											</Td>
										))}
										<Td className='whitespace-nowrap'>{product && formatSize(product)}</Td>
										<Td num>{product && formatNumber(Number(product.weight_kg))}</Td>
										<Td num>{product && formatNumber(volumeM3(product, Number(row.quantity) || 0), 2)}</Td>
										<Td num strong>
											{isComplete(row) && <Pair sum={sumByProduct.get(row.product)?.goods_sum} />}
										</Td>
										<Td>{product && (product.warehouse_name || "Bog'lanmagan")}</Td>
										<Td>
											<div className='flex justify-end gap-1.5'>
												<Button
													type='button'
													variant='success'
													size='icon'
													title="Kod qo'shish"
													aria-label={`${position}dan keyin kod qo'shish`}
													onClick={() => addRowAfter(row.key)}
												>
													<FaPlus />
												</Button>
												<Button
													type='button'
													variant='danger'
													size='icon'
													title="O'chirish"
													aria-label={`${position}ni o'chirish`}
													onClick={() => removeRow(row.key)}
												>
													<FaTimes />
												</Button>
											</div>
										</Td>
									</TableRow>
								);
							})}
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={2}>Jami</Td>
								<Td num>{formatCount(rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0))}</Td>
								<Td colSpan={3} />
								<Td num>{calculated && formatNumber(calculated.weight_kg, 1)}</Td>
								<Td num>{calculated && formatNumber(calculated.volume_m3, 2)}</Td>
								<Td num>
									<Pair sum={calculated?.goods_sum} />
								</Td>
								<Td colSpan={2} />
							</TableRow>
						</TableBody>
					</FixedTable>
				</div>
			</Panel>

			<div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(300px,1fr)]'>
				<Panel title='Xarajatlar'>
					<ExpenseFields value={expenses} onChange={setExpenses} rate={rate} />
				</Panel>
				<CalculationPanel
					query={calculateQuery}
					stale={calculation.isWaiting || calculateQuery.isFetching}
					formError={(attempted && validate()) || saveError}
					disabled={!canWrite}
					submitLabel={cargo ? 'Saqlash' : "Yukni jo'natish"}
					submitting={saveMutation.isPending}
					onSubmit={handleSubmit}
				/>
			</div>

			{addingProduct && (
				<ProductFormModal
					consignor={{ id: values.consignor, name: values.consignorName }}
					onClose={() => setAddingProduct(false)}
					onSaved={(product) => {
						const added = { product: String(product.id), label: `${product.code}, ${product.name}` };
						// Fill the first row still without a product, or append one.
						setRows((prev) => {
							const free = prev.findIndex((row) => !row.product);
							if (free < 0) return [...prev, { ...emptyRow(), ...added }];
							return prev.map((row, index) => (index === free ? { ...row, ...added } : row));
						});
					}}
				/>
			)}
		</>
	);
}
