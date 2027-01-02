import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { Pair, TableStatus, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { formatCount, formatSize, formatYuanRate, toDollarPerYuan, volumeM3 } from '@/pages/Logistics/money';
import {
	createActiveWarehouseLoader,
	loadActiveCompanyOptions,
	loadCompanyWithWarehouseOptions,
	loadTypeSkladOptions,
	withSavedOption,
} from '@/pages/Logistics/options';
import { useDebouncedPayload } from '@/pages/Logistics/useCalculation';
import { TRIP_LIST_PATH, useLeaveTo } from '@/pages/Logistics/useGoBack';
import { useLogisticsWarehouseQuery } from '@/services/logistics-warehouse/logistics-warehouse.queries';
import { useSaveTripMutation, useTripCalculateQuery, useWarehouseStockQuery } from '@/services/logistics/logistics.queries';
import type { LogisticsStockItem, TripDetail } from '@/services/logistics/logistics.types';

/** #, tovar, yuk, qoldiq, jo'natiladi, qoladi, o'lchami, kg, hajm, narxi, summa, bizdagi tovar */
const COLUMN_WIDTHS = [34, 180, 75, 75, 110, 75, 140, 80, 80, 100, 115, 150];

/** One code of one cargo that can go on the trip. */
interface Row {
	/** `cargo_item` */
	id: number;
	code: string;
	warehouseName: string | null;
	/** The most that can be sent: the stock, plus what the trip being edited already holds. */
	max: number;
	/** Missing when the trip took the whole stock, so there is no stock row any more. */
	stock?: LogisticsStockItem;
	unitPrice?: LogisticsStockItem['unit_price'];
}

function buildRows(stock: LogisticsStockItem[], trip?: TripDetail): Row[] {
	const saved = new Map((trip?.items ?? []).map((item) => [item.cargo_item, item]));
	const rows: Row[] = stock.map((item) => {
		const own = saved.get(item.id);
		saved.delete(item.id);
		return {
			id: item.id,
			code: codeLabel(item),
			warehouseName: item.warehouse_name,
			max: own ? Number(own.max_counted ?? Number(own.quantity) + Number(item.stock_quantity)) : Number(item.stock_quantity),
			stock: item,
			unitPrice: item.unit_price,
		};
	});
	const soldOut = [...saved.values()].map((item) => ({
		id: item.cargo_item,
		code: codeLabel(item),
		warehouseName: item.warehouse_name,
		max: Number(item.max_counted ?? item.quantity),
		unitPrice: item.unit_costs?.goods,
	}));
	return [...soldOut, ...rows];
}

export default function TripForm({ trip }: { trip?: TripDetail }) {
	const leaveTo = useLeaveTo();
	const { notify } = useNotification();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const [searchParams] = useSearchParams();
	const saveMutation = useSaveTripMutation();
	const [requestKey] = useState(generateId);
	const rate = toDollarPerYuan(trip?.rate ?? yuanExchangeRate?.dollar_per_yuan);

	const [values, setValues] = useState(() => ({
		company: String(trip?.logistics_company ?? ''),
		companyName: trip?.logistics_company_name ?? '',
		// "O'zbekistonga jo'natish" on a cargo opens this page with its warehouse.
		warehouse: String(trip?.logistics_warehouse ?? searchParams.get('warehouse') ?? ''),
		warehouseName: trip?.logistics_warehouse_name ?? '',
		typeSklad: String(trip?.type_sklad ?? ''),
		typeSkladName: trip?.type_sklad_name ?? '',
		date: trip?.date ?? todayTashkent(),
		transport: String(trip?.transport_company ?? ''),
		transportName: trip?.transport_company_name ?? '',
		truckNumber: trip?.truck_number ?? '',
		driverPhone: trip?.driver_phone ?? '',
		note: trip?.note ?? '',
	}));
	const [quantities, setQuantities] = useState<Record<number, string>>(() =>
		Object.fromEntries((trip?.items ?? []).map((item) => [item.cargo_item, String(Number(item.quantity))])),
	);
	const [search, setSearch] = useState('');
	/** From here on the first thing still missing is shown, and goes away as it is filled in. */
	const [attempted, setAttempted] = useState(false);
	const [saveError, setSaveError] = useState('');

	const set = (patch: Partial<typeof values>) => setValues((prev) => ({ ...prev, ...patch }));

	const warehouseId = Number(values.warehouse) || undefined;
	// Names for a warehouse that came from the URL.
	const { data: warehouse } = useLogisticsWarehouseQuery(values.warehouseName ? undefined : warehouseId);
	const company = values.company || String(warehouse?.logistics_company ?? '');
	const companyName = values.companyName || (warehouse?.logistics_company_detail?.name ?? warehouse?.logistics_company_name ?? '');
	const loadWarehouses = useMemo(
		() => createActiveWarehouseLoader(Number(company) || undefined),
		[company],
	);

	// The saved company stays in the list even if it has been deleted since.
	const [loadTransport] = useState(() =>
		withSavedOption(loadActiveCompanyOptions, { value: values.transport, label: values.transportName }),
	);

	const stockQuery = useWarehouseStockQuery(warehouseId);
	const rows = useMemo(() => buildRows(stockQuery.data ?? [], trip), [stockQuery.data, trip]);
	const term = search.trim().toLowerCase();
	const shownRows = term ? rows.filter((row) => row.code.toLowerCase().includes(term)) : rows;
	const quantityOf = (row: Row) => Number(quantities[row.id]) || 0;
	const chosen = rows.filter((row) => quantityOf(row) > 0);
	const items = chosen.map((row) => ({ cargo_item: row.id, quantity: quantityOf(row) }));
	const excess = chosen.find((row) => quantityOf(row) > row.max);

	const calculation = useDebouncedPayload(
		warehouseId !== undefined && items.length > 0 && !excess
			? { ...(trip && { trip: trip.id }), logistics_warehouse: warehouseId, items }
			: null,
	);
	const calculateQuery = useTripCalculateQuery(calculation.payload);
	const calculated = calculateQuery.isError ? undefined : calculateQuery.data;
	const sumByItem = new Map((calculated?.items ?? []).map((item) => [item.cargo_item, item]));

	const totalMax = rows.reduce((sum, row) => sum + row.max, 0);
	const totalSent = rows.reduce((sum, row) => sum + quantityOf(row), 0);

	function validate(): string {
		if (!warehouseId) return 'Qaysi logistika skladidan chiqishini tanlang';
		if (!values.typeSklad) return 'Bizning skladni tanlang';
		if (!values.date) return 'Sanani tanlang';
		if (!values.transport) return 'Transport firmasini tanlang';
		if (!values.truckNumber.trim()) return 'Fura raqamini kiriting';
		if (items.length === 0) return "Jo'natiladigan sonini kiriting";
		if (excess) return `${excess.code}: skladda faqat ${formatCount(excess.max)} ta bor`;
		return '';
	}

	async function handleSubmit() {
		setAttempted(true);
		setSaveError('');
		if (validate() || !warehouseId) return;
		try {
			const saved = await saveMutation.mutateAsync({
				id: trip?.id,
				payload: {
					...(!trip && { request_key: requestKey }),
					date: values.date,
					logistics_warehouse: warehouseId,
					type_sklad: Number(values.typeSklad),
					truck_number: values.truckNumber.trim(),
					driver_phone: values.driverPhone.trim(),
					note: values.note.trim(),
					transport_company: Number(values.transport),
					items,
				},
			});
			notify({
				title: trip ? `Reys saqlandi: ${saved.number}` : `Reys ${saved.number} jo'natildi`,
				text:
					trip?.state === 'review' && saved.state === 'road'
						? "Tovar qatorlari o'zgargani uchun sanoq o'chdi, qaytadan sanaladi."
						: undefined,
			});
			leaveTo(`/logistics/history/trips/${saved.id}`);
		} catch (err) {
			setSaveError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<>
			<Panel
				title={<BackTitle fallback={TRIP_LIST_PATH}>{trip ? `Reysni tahrirlash: ${trip.number}` : "O'zbekistonga yuk chiqarish"}</BackTitle>}
				actions={<span className='text-xs'>{formatYuanRate(rate) || 'Yuan kursi belgilanmagan'}</span>}
			>
				<div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
					<FormField label='Qaysi logistikadan' required horizontal={false} className='mb-0'>
						<Combobox
							value={company}
							selectedLabel={companyName}
							onChange={(id, option) => {
								set({ company: id, companyName: option?.label ?? '', warehouse: '', warehouseName: '' });
								setQuantities({});
							}}
							loadOptions={loadCompanyWithWarehouseOptions}
							disabled={trip !== undefined}
						/>
					</FormField>
					<FormField label='Qaysi skladidan' required horizontal={false} className='mb-0'>
						<Combobox
							key={company}
							value={values.warehouse}
							selectedLabel={values.warehouseName || warehouse?.name}
							onChange={(id, option) => {
								if (id === values.warehouse) return;
								set({ company, companyName, warehouse: id, warehouseName: option?.label ?? '' });
								setQuantities({});
							}}
							loadOptions={loadWarehouses}
							disabled={trip !== undefined}
						/>
					</FormField>
					<FormField label='Bizning sklad' required horizontal={false} className='mb-0'>
						<Combobox
							value={values.typeSklad}
							selectedLabel={values.typeSkladName}
							onChange={(typeSklad, option) => set({ typeSklad, typeSkladName: option?.label ?? '' })}
							loadOptions={loadTypeSkladOptions}
						/>
					</FormField>
					<FormField label='Sana' required horizontal={false} className='mb-0'>
						<DatePicker value={values.date} onChange={(date) => set({ date })} />
					</FormField>
					<FormField label='Transport firmasi' required horizontal={false} className='mb-0'>
						<Combobox
							value={values.transport}
							selectedLabel={values.transportName}
							onChange={(transport, option) => set({ transport, transportName: option?.label ?? '' })}
							loadOptions={loadTransport}
						/>
					</FormField>
					<FormField label='Fura raqami' required htmlFor='trip-truck' horizontal={false} className='mb-0'>
						<Input id='trip-truck' value={values.truckNumber} onChange={(e) => set({ truckNumber: e.target.value })} />
					</FormField>
					<FormField label='Haydovchi telefoni' htmlFor='trip-phone' horizontal={false} className='mb-0'>
						<Input
							id='trip-phone'
							type='tel'
							value={values.driverPhone}
							onChange={(e) => set({ driverPhone: e.target.value })}
						/>
					</FormField>
					<FormField label='Izoh' htmlFor='trip-note' horizontal={false} className='mb-0'>
						<Input id='trip-note' value={values.note} onChange={(e) => set({ note: e.target.value })} />
					</FormField>
				</div>
			</Panel>

			<Panel
				title='Tovarlar'
				actions={
					<>
						<Input
							aria-label="Tovar kodi bo'yicha qidirish"
							className='w-[200px]'
							placeholder='Tovar kodi'
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
						<Button
							type='button'
							variant='success'
							size='sm'
							disabled={shownRows.length === 0}
							onClick={() =>
								setQuantities((prev) => ({
									...prev,
									...Object.fromEntries(shownRows.map((row) => [row.id, String(row.max)])),
								}))
							}
						>
							Hammasini tanlash
						</Button>
					</>
				}
			>
				<div className='overflow-x-auto'>
					<FixedTable widths={COLUMN_WIDTHS}>
						<TableHeader>
							<TableRow>
								<Th>#</Th>
								<Th>Logistika tovari</Th>
								<Th>Yuk</Th>
								<Th num>Qoldiq</Th>
								<Th num>Jo'natiladi</Th>
								<Th num>Qoladi</Th>
								<Th>Eni × bo'yi × bal., m</Th>
								<Th num>Kg</Th>
								<Th num>Hajm, m³</Th>
								<Th num>Narxi</Th>
								<Th num>Summa</Th>
								<Th>Bizdagi tovar</Th>
							</TableRow>
						</TableHeader>
						<TableBody>
							{warehouseId === undefined ? (
								<TableRow>
									<Td colSpan={12} className='py-4 text-center'>
										Avval logistika skladini tanlang
									</Td>
								</TableRow>
							) : (
								<TableStatus query={stockQuery} count={shownRows.length} colSpan={12} empty="Bu skladda qoldiq yo'q" />
							)}
							{shownRows.map((row, index) => {
								const quantity = quantityOf(row);
								return (
									<TableRow key={row.id}>
										<Td>{index + 1}</Td>
										<Td>
											<span className='font-semibold text-ca-heading'>{row.code}</span>
										</Td>
										<Td>{row.stock?.cargo_number}</Td>
										<Td num strong>
											{formatCount(row.max)}
										</Td>
										<Td>
											<PriceInput
												aria-label={`${row.code}: jo'natiladi`}
												aria-invalid={quantity > row.max}
												className={quantity > row.max ? 'border-ca-red text-right' : 'text-right'}
												decimals={0}
												value={quantities[row.id] ?? ''}
												onChange={(value) =>
													setQuantities((prev) => ({ ...prev, [row.id]: value.replace('.', '') }))
												}
											/>
										</Td>
										<Td num className={quantity > row.max ? 'text-ca-red' : undefined}>
											{formatCount(row.max - quantity)}
										</Td>
										<Td className='whitespace-nowrap'>{row.stock && formatSize(row.stock)}</Td>
										<Td num>{row.stock && formatNumber(Number(row.stock.weight_kg))}</Td>
										<Td num>{row.stock && formatNumber(volumeM3(row.stock, quantity), 2)}</Td>
										<Td num>
											<Pair sum={row.unitPrice} />
										</Td>
										<Td num strong>
											{quantity > 0 && <Pair sum={sumByItem.get(row.id)?.goods_sum} />}
										</Td>
										<Td>{row.warehouseName}</Td>
									</TableRow>
								);
							})}
							{rows.length > 0 && (
								<TableRow className={TOTAL_ROW_CLASS}>
									<Td colSpan={3}>Jami</Td>
									<Td num>{formatCount(totalMax)}</Td>
									<Td num>{formatCount(totalSent)}</Td>
									<Td num>{formatCount(totalMax - totalSent)}</Td>
									<Td />
									<Td num>{calculated && formatNumber(calculated.weight_kg, 1)}</Td>
									<Td num>{calculated && formatNumber(calculated.volume_m3, 2)}</Td>
									<Td />
									<Td num>
										<Pair sum={calculated?.goods_sum} />
									</Td>
									<Td />
								</TableRow>
							)}
						</TableBody>
					</FixedTable>
				</div>
			</Panel>

			<div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(300px,1fr)]'>
				<Panel title='Xarajatlar'>
					<p className='text-xs'>
						Xarajatlar hozir yozilmaydi. Ular va qo'shimcha foiz O'zbekistonda sanab qabul qilishda yoziladi, asl narx o'shanda chiqadi.
					</p>
				</Panel>
				<CalculationPanel
					query={calculateQuery}
					stale={calculation.isWaiting || calculateQuery.isFetching}
					formError={(attempted && validate()) || saveError}
					disabled={!canWrite}
					goodsLabel="Tovar (1-yo'l xarajati bilan)"
					submitLabel={trip ? 'Saqlash' : "Yukni jo'natish"}
					submitting={saveMutation.isPending}
					onSubmit={handleSubmit}
				/>
			</div>
		</>
	);
}
