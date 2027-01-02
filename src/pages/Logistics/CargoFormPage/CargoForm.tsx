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
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import CalculationPanel from '@/pages/Logistics/components/CalculationPanel';
import { AmountInput } from '@/pages/Logistics/components/DualAmountInput';
import ExcelImport from '@/pages/Logistics/CargoFormPage/ExcelImport';
import ProductFormModal from '@/pages/Logistics/components/ProductFormModal';
import { Pair, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import {
	amountNumber,
	amountPayload,
	amountText,
	type DualAmount,
	EMPTY_AMOUNT,
	formatCount,
	formatSize,
	formatYuanRate,
	PRICE_DECIMALS,
	savedAmount,
	toDollarPerYuan,
	typeYuan,
	volumeM3,
} from '@/pages/Logistics/money';
import {
	createActiveWarehouseLoader,
	createConsignorLoader,
	DIRECT,
	DIRECT_LABEL,
	loadActiveCompanyOptions,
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

/** #, tovar, o'lchami va kg, soni, 1 karobkada, dona ¥, karobka ¥, karobka $, summa, hajm va kg, bizdagi tovar, amal */
const COLUMN_WIDTHS = [34, 170, 130, 90, 80, 95, 100, 95, 115, 95, 110, 84];

interface Row {
	key: string;
	product: string;
	/** Shown until the consignor's products are loaded. */
	label: string;
	/** Boxes. */
	quantity: string;
	/** Price of one box: this is what gets saved. */
	price: DualAmount;
	/** Pieces in a box, as typed; null: the product's own `type_count`. */
	pack: string | null;
	/** Yuan per piece, when the box price is worked out from it; null: the box price itself was typed. */
	piece: string | null;
}

const emptyRow = (): Row => ({
	key: generateId(),
	product: '',
	label: '',
	quantity: '',
	price: EMPTY_AMOUNT,
	pack: null,
	piece: null,
});

/** Box price of `piece` yuan × `pack` pieces: 8.4 × 24 = 201.6. */
function boxPrice(piece: string, pack: string, rate: number): DualAmount {
	const yuan = Number((Number(piece) * Number(pack)).toFixed(PRICE_DECIMALS));
	return yuan > 0 ? typeYuan(String(yuan), rate) : EMPTY_AMOUNT;
}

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
		transport: String(cargo?.transport_company ?? ''),
		transportName: cargo?.transport_company_name ?? '',
		truckNumber: cargo?.truck_number ?? '',
		note: cargo?.note ?? '',
	};
}

export default function CargoForm({ cargo }: { cargo?: CargoDetail }) {
	const leaveTo = useLeaveTo();
	const { notify } = useNotification();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const saveMutation = useSaveCargoMutation();
	const [requestKey] = useState(generateId);
	// A saved cargo keeps its own rate, whatever today's is.
	const rate = toDollarPerYuan(cargo?.rate ?? yuanExchangeRate?.dollar_per_yuan);

	const [values, setValues] = useState(() => initialValues(cargo));
	const [rows, setRows] = useState<Row[]>(() =>
		cargo
			? cargo.items.map((item) => ({
					...emptyRow(),
					key: String(item.id),
					product: String(item.product),
					label: codeLabel(item),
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
		() => (products ?? []).map((p) => ({ value: String(p.id), label: codeLabel(p) })),
		[products],
	);
	const packOf = (row: Row) => row.pack ?? String(productById.get(row.product)?.type_count ?? '');
	/** The typed piece price, or the one that follows from the box price. */
	const pieceOf = (row: Row) => {
		if (row.piece !== null) return row.piece;
		const pack = Number(packOf(row));
		return pack ? amountText(Number(row.price.yuan) / pack) : '';
	};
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
	const loadTransport = useMemo(
		() => withSavedOption(loadActiveCompanyOptions, { value: saved.transport, label: saved.transportName }),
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
		setRows((prev) => prev.map((row) => ({ ...row, product: '', label: '', pack: packOf(row) })));
	}

	function changeProduct(row: Row, product: string, label: string) {
		const pack = String(productById.get(product)?.type_count ?? '');
		setRow(row.key, {
			product,
			label,
			pack: null,
			...(row.piece !== null && { price: boxPrice(row.piece, pack, rate) }),
		});
	}

	function changePack(row: Row, pack: string) {
		setRow(row.key, { pack, ...(row.piece !== null && { price: boxPrice(row.piece, pack, rate) }) });
	}

	function changePiece(row: Row, piece: string) {
		const pack = packOf(row);
		setRow(row.key, { piece: piece || null, pack, price: boxPrice(piece, pack, rate) });
	}

	function validate(): string {
		if (!values.country) return 'Davlatni tanlang';
		if (!values.consignor) return "Jo'natuvchini tanlang";
		if (!values.date) return 'Sanani tanlang';
		if (!values.route) return 'Qaysi logistikaga tushirilishini tanlang';
		if (isDirect && !values.typeSklad) return 'Bizning skladni tanlang';
		if (!isDirect && !values.warehouse) return 'Logistikaning qaysi skladiga tushirilishini tanlang';
		if (!values.transport) return 'Transport firmasini tanlang';
		if (!values.truckNumber.trim()) return 'Fura raqamini kiriting';
		const noPack = rows.findIndex((row) => row.piece !== null && !Number(packOf(row)));
		if (noPack >= 0) return `${noPack + 1}-qator: 1 karobkada nechta donaligini kiriting`;
		const incomplete = rows.findIndex((row) => !isComplete(row));
		if (incomplete >= 0) return `${incomplete + 1}-qator to'liq emas: tovar, soni va narx kerak`;
		if (new Set(rows.map((row) => row.product)).size < rows.length) return 'Bitta kod ikki marta kiritilgan';
		return '';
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
					transport_company: Number(values.transport),
					items: rows.map(toItemPayload),
				},
			});
			notify({
				title: `Yuk saqlandi: ${saved.number}`,
				text:
					cargo?.trip_state === 'review' && saved.trip_state === 'road'
						? "Tovar qatorlari o'zgargani uchun reys sanog'i o'chdi, qaytadan sanaladi."
						: undefined,
			});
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
					<FormField label='Transport firmasi' required horizontal={false} className='mb-0'>
						<Combobox
							value={values.transport}
							selectedLabel={values.transportName}
							onChange={(transport, option) => set({ transport, transportName: option?.label ?? '' })}
							loadOptions={loadTransport}
						/>
					</FormField>
					<FormField label='Izoh' htmlFor='cargo-note' horizontal={false} className='mb-0'>
						<Input id='cargo-note' value={values.note} onChange={(e) => set({ note: e.target.value })} />
					</FormField>
				</div>
			</Panel>

			<Panel
				title='Tovarlar'
				actions={
					<div className='flex flex-wrap justify-end gap-2'>
						<ExcelImport
							consignor={consignorId}
							products={products}
							onImported={({ items, date }) => {
								setRows(
									items.map((item) => ({
										...emptyRow(),
										product: String(item.product),
										label: codeLabel(item),
										quantity: item.quantity,
										pack: item.pack,
										piece: item.piece,
										price: boxPrice(item.piece, item.pack, rate),
									})),
								);
								if (date) set({ date });
							}}
						/>
						<Button
							type='button'
							variant='white'
							size='sm'
							disabled={!values.consignor}
							onClick={() => setAddingProduct(true)}
						>
							<FaPlus className='mr-1.5' /> Yangi tovar
						</Button>
					</div>
				}
			>
				<div className='overflow-x-auto'>
					<FixedTable widths={COLUMN_WIDTHS}>
						<TableHeader>
							<TableRow>
								<Th>#</Th>
								<Th>Logistika tovari</Th>
								<Th>Eni × bo'yi × bal., m</Th>
								<Th num>Karobka soni</Th>
								<Th num>1 kar., dona</Th>
								<Th num>1 dona, ¥</Th>
								<Th num>1 karobka, ¥</Th>
								<Th num>1 karobka, $</Th>
								<Th num>Summa</Th>
								<Th num>Hajm, m³ / kg</Th>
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
												selectedLabel={product ? codeLabel(product) : row.label}
												onChange={(value, option) => changeProduct(row, value, option?.label ?? '')}
												options={productOptions}
												placeholder={values.consignor ? 'Kodni tanlang' : "Avval jo'natuvchini tanlang"}
												emptyText={isProductsLoading ? 'Yuklanmoqda...' : 'Hech narsa topilmadi'}
												disabled={!values.consignor}
											/>
										</Td>
										<Td className='whitespace-nowrap'>
											{product && (
												<>
													{formatSize(product)}
													<small className='block text-[11px]'>{formatNumber(Number(product.weight_kg))} kg</small>
												</>
											)}
										</Td>
										<Td>
											<PriceInput
												aria-label={`Karobka soni, ${position}`}
												className='text-right'
												decimals={0}
												value={row.quantity}
												onChange={(quantity) => setRow(row.key, { quantity: quantity.replace('.', '') })}
											/>
										</Td>
										<Td>
											<PriceInput
												aria-label={`1 karobkada nechta dona, ${position}`}
												className='text-right'
												decimals={0}
												value={packOf(row)}
												onChange={(pack) => changePack(row, pack.replace('.', ''))}
											/>
										</Td>
										<Td>
											<PriceInput
												aria-label={`1 dona narxi yuanda, ${position}`}
												className='text-right'
												placeholder='0'
												decimals={PRICE_DECIMALS}
												value={pieceOf(row)}
												onChange={(piece) => changePiece(row, piece)}
											/>
										</Td>
										{(['yuan', 'dollar'] as const).map((currency) => (
											<Td key={currency}>
												<AmountInput
													currency={currency}
													label={`1 karobka narxi ${currency === 'yuan' ? 'yuanda' : 'dollarda'}, ${position}`}
													className='text-right'
													amount={row.price}
													onChange={(price) => setRow(row.key, { price, piece: null })}
													rate={rate}
												/>
											</Td>
										))}
										<Td num strong>
											{isComplete(row) && <Pair sum={sumByProduct.get(row.product)?.goods_sum} />}
										</Td>
										<Td num>
											{product && (
												<>
													{formatNumber(volumeM3(product, Number(row.quantity) || 0), 2)}
													<small className='block text-[11px]'>
														{formatNumber(Number(product.weight_kg) * (Number(row.quantity) || 0), 1)} kg
													</small>
												</>
											)}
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
								<Td colSpan={3}>Jami</Td>
								<Td num>{formatCount(rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0))}</Td>
								<Td colSpan={4} />
								<Td num>
									<Pair sum={calculated?.goods_sum} />
								</Td>
								<Td num>
									{calculated && (
										<>
											{formatNumber(calculated.volume_m3, 2)}
											<small className='block text-[11px]'>{formatNumber(calculated.weight_kg, 1)} kg</small>
										</>
									)}
								</Td>
								<Td colSpan={2} />
							</TableRow>
						</TableBody>
					</FixedTable>
				</div>
			</Panel>

			<div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(300px,1fr)]'>
				<Panel title='Xarajatlar'>
					<p className='text-xs'>
						Xarajatlar hozir yozilmaydi. Ular {isDirect ? "O'zbekistonda" : 'logistika skladida'} sanab qabul qilishda yoziladi.
					</p>
				</Panel>
				<CalculationPanel
					query={calculateQuery}
					stale={calculation.isWaiting || calculateQuery.isFetching}
					formError={(attempted && validate()) || saveError}
					disabled={!canWrite}
					goodsLabel='Tovar'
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
						const added = { product: String(product.id), label: codeLabel(product) };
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
