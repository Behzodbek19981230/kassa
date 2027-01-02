import { type ReactNode, useState } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import { Navigate } from 'react-router-dom';
import {
	Button,
	Combobox,
	Panel,
	PriceInput,
	FixedTable,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { Difference } from '@/pages/Logistics/components/Difference';
import LinkProductModal from '@/pages/Logistics/components/LinkProductModal';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import { Filter, FormError, InfoGrid, Pair, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import CostPreview from '@/pages/Logistics/CountPage/CostPreview';
import ExpensesEditor from '@/pages/Logistics/CountPage/ExpensesEditor';
import {
	addSums,
	type ExpenseRow,
	expenseRowError,
	hasTransport,
	percentError,
	type Sum,
	toExpensesPayload,
} from '@/pages/Logistics/CountPage/expenseRows';
import { customsSum } from '@/pages/Logistics/customs';
import { formatCount, toDollarPerYuan } from '@/pages/Logistics/money';
import { formatNumber } from '@/lib/number';
import { PAYER_OPTIONS } from '@/pages/Logistics/options';
import { useDebouncedPayload } from '@/pages/Logistics/useCalculation';
import { useLeaveTo } from '@/pages/Logistics/useGoBack';
import { type LogisticsDocumentKind, useCountMutation } from '@/services/logistics/logistics.queries';
import type { ShortagePayer } from '@/services/logistics/logistics.types';

/** Tovar kodi, bizdagi tovar, jo'natilgan, sanaldi, farq */
const COLUMN_WIDTHS = [200, 300, 100, 140, 90];
/** A trip also shows each product's volume and weight, and for Super Admin its customs. */
const TRIP_COLUMN_WIDTHS = [200, 250, 100, 100, 100, 120, 90];
const CUSTOMS_COLUMN_WIDTHS = [200, 220, 100, 100, 100, 120, 130, 110, 120, 80];

interface CountItem {
	id: number;
	product: number;
	code: string;
	code_label?: string;
	/** Of one piece; trips only. */
	weight_kg?: string;
	unit_volume_m3?: string;
	warehouse: number | null;
	warehouse_name: string | null;
	quantity: number;
	/** The most that can be entered; null: no limit. */
	max: number | null;
}

export interface CountDocument {
	kind: LogisticsDocumentKind;
	id: number;
	title: string;
	/** Where "Orqaga" leads when the page was opened by a direct link. */
	listPath: string;
	/** Shown once the count is accepted. */
	detailPath: string;
	isCounted: boolean;
	redirectTo?: string;
	recountRequired: boolean;
	/** A saved count being corrected before it is confirmed; the form starts with it. */
	saved?: { counts: Record<number, string>; payer?: ShortagePayer; noTransport: boolean };
	/** Whether who pays for a shortage is decided here. */
	hasPayer: boolean;
	date: string;
	info: [label: string, value: ReactNode][];
	items: CountItem[];
	/** Trips only: the saved customs. `byCounted`: goods straight from the factory are charged by what was counted. */
	customs?: { perKg: Record<number, string>; company: string; companyName: string; byCounted: boolean };
	/** What the expense form starts with. */
	expenses: ExpenseRow[];
	/** null: a cargo, which has no extra percent. */
	extraPercent: string | null;
	goodsLabel: string;
	/** Money of the goods, for the quantities being counted. */
	goodsOf: (quantityOf: (id: number) => number) => Sum;
}

const RECOUNT_MESSAGE = 'Avvalgi sanashda farq chiqqan, qayta sanang.';

export default function CountForm({ document }: { document: CountDocument }) {
	const { kind, id, items, listPath, detailPath } = document;
	const leaveTo = useLeaveTo();
	const { notify } = useNotification();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const { canManageLogistics, canEditLogisticsProducts } = usePermissions();
	const mutation = useCountMutation(kind);
	const [counts, setCounts] = useState<Record<number, string>>(document.saved?.counts ?? {});
	const [payer, setPayer] = useState<ShortagePayer>(document.saved?.payer ?? 'consignor');
	/** Set after a count with a difference: the warning text. The next confirmation is then final. */
	const [recountMessage, setRecountMessage] = useState(document.recountRequired ? RECOUNT_MESSAGE : '');
	const [linking, setLinking] = useState<CountItem | null>(null);
	const [formError, setFormError] = useState('');
	const [expenses, setExpenses] = useState(document.expenses);
	const [percent, setPercent] = useState(document.extraPercent);
	const [noTransport, setNoTransport] = useState(document.saved?.noTransport ?? false);
	const [perKg, setPerKg] = useState<Record<number, string>>(document.customs?.perKg ?? {});
	const [customsCompany, setCustomsCompany] = useState({
		company: document.customs?.company ?? '',
		companyName: document.customs?.companyName ?? '',
	});

	const isFilled = (item: CountItem) => (counts[item.id] ?? '') !== '';
	const difference = (item: CountItem) => (isFilled(item) ? Number(counts[item.id]) - Number(item.quantity) : null);
	const overLimit = (item: CountItem) => item.max !== null && Number(counts[item.id] || 0) > Number(item.max);
	const allFilled = items.length > 0 && items.every(isFilled);
	const excess = items.find(overLimit);
	const unlinked = items.find((item) => !item.warehouse);
	const isReady = allFilled && !excess;
	// Expenses are Super Admin's: from anyone else the backend refuses these fields, and accepts the count without them.
	const showExpenses = canManageLogistics && canWrite;
	const isTrip = kind === 'trip';
	const withCustoms = showExpenses && isTrip;
	const rate = toDollarPerYuan(yuanExchangeRate?.dollar_per_yuan);
	const payload = items.map((item) => ({
		id: item.id,
		counted: Number(counts[item.id] || 0),
		...(withCustoms && Number(perKg[item.id]) > 0 && { customs_kg_dollar: String(Number(perKg[item.id])) }),
	}));
	const customsQuantity = (item: CountItem) => {
		if (!document.customs?.byCounted) return Number(item.quantity);
		return isFilled(item) ? Number(counts[item.id]) : 0;
	};
	const rowCustoms = (item: CountItem) => customsSum(perKg[item.id], item.weight_kg, customsQuantity(item), rate);
	const totalCustoms = addSums(
		...items.map((item) => {
			const sum = rowCustoms(item);
			return { yuan: Number(sum?.yuan ?? 0), dollar: Number(sum?.dollar ?? 0) };
		}),
	);
	/** Per piece and for the whole row. */
	const size = (unit: string | undefined, quantity: number, decimals: number) =>
		Number(unit) > 0 ? (
			<>
				{formatNumber(Number(unit), 6)}
				<small className='block text-ca-text'>{formatNumber(Number(unit) * quantity, decimals)}</small>
			</>
		) : (
			'—'
		);
	const totalSize = (key: 'weight_kg' | 'unit_volume_m3') =>
		items.reduce((sum, item) => sum + Number(item[key] ?? 0) * Number(item.quantity), 0);
	const expensesError = showExpenses
		? (expenses.map(expenseRowError).find(Boolean) ?? '') || percentError(percent ?? '')
		: '';
	const expenseFields = showExpenses && {
		expenses: toExpensesPayload(expenses),
		...(percent !== null && { extra_percent: String(Number(percent) || 0) }),
		no_transport: !hasTransport(expenses),
		...(withCustoms && customsCompany.company && { customs_company: Number(customsCompany.company) }),
	};

	const showPreview = kind === 'trip' && canManageLogistics;
	const preview = useDebouncedPayload(
		showPreview && isReady && !unlinked && !expensesError ? { items: payload, ...expenseFields } : null,
	);

	const showPayer = document.hasPayer && canManageLogistics && items.some((item) => (difference(item) ?? 0) < 0);
	const totalDifference = allFilled ? items.reduce((sum, item) => sum + (difference(item) ?? 0), 0) : null;

	if (document.redirectTo) return <Navigate to={document.redirectTo} replace />;
	// Also where an accepted count lands once the document is refetched.
	if (document.isCounted) return <Navigate to={detailPath} replace />;

	async function handleConfirm() {
		if (!allFilled) return setFormError('Hamma kod sanalishi kerak');
		if (excess) return setFormError(`${codeLabel(excess)}: eng ko'pi ${formatCount(excess.max)} ta, ortig'i hujjatda yo'q`);
		if (unlinked) return setFormError(`${codeLabel(unlinked)}: avval bizdagi tovarga bog'lang`);
		if (expensesError) return setFormError(`Xarajatlar: ${expensesError}`);
		if (showExpenses && !hasTransport(expenses) && !noTransport) {
			return setFormError("Transport summasini yozing yoki \"Transport puli yo'q\"ni belgilang");
		}
		if (withCustoms) {
			const unpriced = items.find((item) => !(Number(perKg[item.id]) > 0));
			if (unpriced) return setFormError(`Rastamojka majburiy, 1 kg narxini yozing: ${codeLabel(unpriced)}`);
			if (!customsCompany.company && !customsCompany.companyName) {
				return setFormError("Rastamojka kimga to'lanishini tanlang");
			}
		}
		setFormError('');
		try {
			const result = await mutation.mutateAsync({
				id,
				payload: {
					items: payload,
					...expenseFields,
					...(recountMessage && { recount: true }),
					...(showPayer && { shortage_payer: payer }),
				},
			});
			if (result.status === 'recount') {
				const recount = new Set(result.items);
				setRecountMessage(result.message || RECOUNT_MESSAGE);
				setCounts((prev) =>
					Object.fromEntries(Object.entries(prev).filter(([itemId]) => !recount.has(Number(itemId)))),
				);
				window.scrollTo({ top: 0, behavior: 'smooth' });
				return;
			}
			notify(
				kind === 'cargo'
					? {
							title: 'Logistika skladiga qabul qilindi',
							text: result.document.state === 'waiting' ? 'Farqning sababi aniqlanguncha kutadi' : undefined,
						}
					: { title: 'Sanoq saqlandi', text: 'Super Admin tasdiqlagach tovar skladga kiradi.' },
			);
			leaveTo(detailPath);
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Tasdiqlashda xatolik yuz berdi'));
		}
	}

	return (
		<>
			<Panel
				title={<BackTitle fallback={listPath}>{document.title}</BackTitle>}
			>
				<InfoGrid items={[...document.info, ["Jo'natilgan sana", formatDate(document.date)]]} />
			</Panel>

			{recountMessage && (
				<div
					role='alert'
					className='mb-5 flex items-center gap-2 rounded border border-ca-orange bg-ca-orange/15 px-4 py-3 text-sm font-semibold text-ca-heading'
				>
					<FaExclamationTriangle className='shrink-0 text-ca-orange' />
					{recountMessage}
				</div>
			)}

			<Panel title={showExpenses ? '1. Tovarni sanash' : 'Tovarlar'}>
				<div className='overflow-x-auto'>
					<FixedTable widths={withCustoms ? CUSTOMS_COLUMN_WIDTHS : isTrip ? TRIP_COLUMN_WIDTHS : COLUMN_WIDTHS}>
						<TableHeader>
							<TableRow>
								<Th>Tovar kodi</Th>
								<Th>Bizdagi tovar</Th>
								{isTrip && (
									<>
										<Th num>Hajmi, m³ (1 / jami)</Th>
										<Th num>Og'irligi, kg (1 / jami)</Th>
									</>
								)}
								<Th num>Jo'natilgan</Th>
								<Th num>Sanaldi</Th>
								{withCustoms && (
									<>
										<Th num>Rastamojka, 1 kg ($)</Th>
										<Th num>Rastamojka, 1 tasiga</Th>
										<Th num>Rastamojka, jami</Th>
									</>
								)}
								<Th num>Farq</Th>
							</TableRow>
						</TableHeader>
						<TableBody>
							{items.map((item) => (
								<TableRow key={item.id}>
									<Td strong>{codeLabel(item)}</Td>
									<Td>
										{item.warehouse ? (
											item.warehouse_name
										) : canEditLogisticsProducts && canWrite ? (
											<Button type='button' variant='warning' onClick={() => setLinking(item)}>
												Tovarga bog'lash
											</Button>
										) : (
											<span className='text-ca-red'>Bog'lanmagan</span>
										)}
									</Td>
									{isTrip && (
										<>
											<Td num>{size(item.unit_volume_m3, Number(item.quantity), 3)}</Td>
											<Td num>{size(item.weight_kg, Number(item.quantity), 2)}</Td>
										</>
									)}
									<Td num>{formatCount(item.quantity)}</Td>
									<Td num>
										<PriceInput
											aria-label={`${codeLabel(item)}: sanaldi`}
											aria-invalid={overLimit(item)}
											className={overLimit(item) ? 'border-ca-red text-right' : 'text-right'}
											decimals={0}
											value={counts[item.id] ?? ''}
											onChange={(value) => setCounts((prev) => ({ ...prev, [item.id]: value.replace('.', '') }))}
										/>
										{overLimit(item) && (
											<small className='text-ca-red'>eng ko'pi {formatCount(item.max)}</small>
										)}
									</Td>
									{withCustoms && (
										<>
											<Td num>
												<PriceInput
													aria-label={`${codeLabel(item)}: rastamojka 1 kg narxi`}
													className='text-right'
													placeholder='0.00'
													decimals={4}
													value={perKg[item.id] ?? ''}
													onChange={(value) => {
														setPerKg((prev) => ({ ...prev, [item.id]: value }));
														setFormError('');
													}}
												/>
											</Td>
											<Td num>
												<Pair sum={customsSum(perKg[item.id], item.weight_kg, 1, rate)} />
											</Td>
											<Td num>
												<Pair sum={rowCustoms(item)} />
											</Td>
										</>
									)}
									<Td num strong>
										<Difference value={difference(item)} />
									</Td>
								</TableRow>
							))}
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={2}>Jami</Td>
								{isTrip && (
									<>
										<Td num>{formatNumber(totalSize('unit_volume_m3'), 3)}</Td>
										<Td num>{formatNumber(totalSize('weight_kg'), 2)}</Td>
									</>
								)}
								<Td num>{formatCount(items.reduce((sum, item) => sum + Number(item.quantity), 0))}</Td>
								<Td num>{formatCount(payload.reduce((sum, item) => sum + item.counted, 0))}</Td>
								{withCustoms && (
									<>
										<Td />
										<Td />
										<Td num>
											<Pair sum={{ yuan: String(totalCustoms.yuan), dollar: String(totalCustoms.dollar) }} />
										</Td>
									</>
								)}
								<Td num>
									<Difference value={totalDifference} />
								</Td>
							</TableRow>
						</TableBody>
					</FixedTable>
				</div>

				{showPayer && (
					<div className='mt-4 max-w-xs'>
						<Filter label="Kamomadni kim to'laydi">
							<Combobox
								value={payer}
								onChange={(value) => value && setPayer(value as ShortagePayer)}
								options={PAYER_OPTIONS}
							/>
						</Filter>
					</div>
				)}
			</Panel>

			{showExpenses && (
				<ExpensesEditor
					title='2. Xarajatlar'
					rows={expenses}
					onChange={(rows) => {
						setExpenses(rows);
						setFormError('');
					}}
					percent={percent}
					onPercentChange={setPercent}
					noTransport={noTransport}
					onNoTransportChange={(checked) => {
						setNoTransport(checked);
						setFormError('');
					}}
					rate={rate}
					customs={
						withCustoms
							? {
									sum: totalCustoms,
									...customsCompany,
									onChange: (company, companyName) => {
										setCustomsCompany({ company, companyName });
										setFormError('');
									},
								}
							: undefined
					}
					goodsLabel={document.goodsLabel}
					goods={document.goodsOf((itemId) => {
						// Rows not counted yet stand for what was sent.
						const typed = counts[itemId] ?? '';
						return Number(typed === '' ? items.find((item) => item.id === itemId)?.quantity : typed) || 0;
					})}
					totalLabel={kind === 'cargo' ? 'Skladga kiradi' : 'Jami'}
				/>
			)}

			{showPreview && <CostPreview tripId={id} payload={preview.payload} stale={preview.isWaiting} />}

			<FormError message={formError} />
			<div className='flex justify-end'>
				<Button
					type='button'
					variant='success'
					size='lg'
					loading={mutation.isPending}
					disabled={!canWrite}
					onClick={handleConfirm}
				>
					{kind === 'cargo' ? 'Tasdiqlash' : 'Sanoqni saqlash'}
				</Button>
			</div>

			{linking && (
				<LinkProductModal
					product={{ id: linking.product, code: codeLabel(linking) }}
					onClose={() => setLinking(null)}
				/>
			)}
		</>
	);
}
