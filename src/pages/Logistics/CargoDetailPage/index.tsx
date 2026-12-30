import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Combobox, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import EstimateModal from '@/pages/Logistics/CargoDetailPage/EstimateModal';
import ConfirmAction from '@/pages/Logistics/components/ConfirmAction';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import ExpenseModal from '@/pages/Logistics/components/ExpenseModal';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import { Difference } from '@/pages/Logistics/components/Difference';
import {
	Filter,
	hasField,
	InfoGrid,
	Money,
	PageStatus,
	Pair,
	StateBadge,
	Td,
	Th,
	TOTAL_ROW_CLASS,
} from '@/pages/Logistics/components/shared';
import { unitCostColumns } from '@/pages/Logistics/unitCosts';
import { formatCount, formatYuanRate, toDollarPerYuan } from '@/pages/Logistics/money';
import { CARGO_STATES, PAYER_OPTIONS } from '@/pages/Logistics/options';
import { CARGO_LIST_PATH, openedFrom } from '@/pages/Logistics/useGoBack';
import { useCargoQuery, useSetShortagePayerMutation } from '@/services/logistics/logistics.queries';
import { logisticsService } from '@/services/logistics/logistics.service';
import type { CargoItem, ShortagePayer } from '@/services/logistics/logistics.types';

export default function CargoDetailPage() {
	const id = Number(useParams().id);
	const navigate = useNavigate();
	const { notify } = useNotification();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const { canManageLogistics, isSuperAdmin } = usePermissions();
	const canManage = canManageLogistics && canWrite;
	const query = useCargoQuery(id);
	const payerMutation = useSetShortagePayerMutation();
	const [isAddingExpense, setIsAddingExpense] = useState(false);
	const [isEstimating, setIsEstimating] = useState(false);

	const cargo = query.data;
	if (!cargo) return <PageStatus query={query} backTo={CARGO_LIST_PATH} />;

	const { items } = cargo;
	const rate = toDollarPerYuan(yuanExchangeRate?.dollar_per_yuan ?? cargo.rate);
	const total = (key: 'quantity' | 'stock_quantity' | 'sent_quantity' | 'lost_quantity') =>
		items.reduce((sum, item) => sum + Number(item[key]), 0);
	const isCounted = cargo.counted_at !== null;
	// A cargo sent straight to Uzbekistan is counted on its trip, so its state is what tells.
	const isAccepted = isCounted || ['partial', 'waiting', 'done'].includes(cargo.state);
	const hasDifference = items.some((item) => item.shortage_quantity > 0 || item.surplus_quantity > 0);
	const hasLost = total('lost_quantity') > 0;
	const showMoney = hasField(items, 'price_yuan', false);
	const unitColumns = showMoney ? unitCostColumns(items).filter((column) => column.key !== 'goods') : [];
	const itemDifference = (item: CargoItem) =>
		item.counted_quantity === null ? null : item.surplus_quantity - item.shortage_quantity;

	async function handlePayer(value: string) {
		if (!value) return;
		try {
			await payerMutation.mutateAsync({ id, payer: value as ShortagePayer });
			notify({ title: "Kamomad to'lovchisi o'zgardi" });
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "O'zgartirib bo'lmadi") });
		}
	}

	return (
		<>
			<Panel
				title={
					<BackTitle fallback={CARGO_LIST_PATH}>
						Yuk {cargo.number} <StateBadge state={cargo.state} styles={CARGO_STATES} label={cargo.state_display} onHeader />
						{cargo.trip_state === 'review' && (
							<Badge variant='primary' className='ml-1.5 px-2.5 py-1 text-xs ring-1 ring-white/80'>
								Tasdiq kutmoqda
							</Badge>
						)}
					</BackTitle>
				}
				actions={
					<div className='flex flex-wrap justify-end gap-2'>
						<ExportButtons path={`cargo/${id}`} name={`yuk-${cargo.number}`} />
						{isSuperAdmin && (
							<Button variant='danger' size='sm' onClick={() => setIsEstimating(true)}>
								Umumiy hisob PDF
							</Button>
						)}
						{canManage && !isAccepted && (
							<Button
								variant='warning'
								size='sm'
								onClick={() => navigate(`/logistics/history/cargos/${id}/edit`, openedFrom(`/logistics/history/cargos/${id}`))}
							>
								Tahrirlash
							</Button>
						)}
						{canManage && !isAccepted && (
							<ConfirmAction
								label="O'chirish"
								variant='danger'
								size='sm'
								heading={`Yukni o'chirish: ${cargo.number}`}
								confirmLabel="O'chirish"
								successTitle="Yuk o'chirildi"
								run={() => logisticsService.deleteCargo(id)}
								onDone={() => navigate(CARGO_LIST_PATH, { replace: true })}
							>
								<p>{cargo.trip ? "Yuk va u bilan ochilgan reys o'chiriladi." : "Yuk butunlay o'chiriladi."}</p>
							</ConfirmAction>
						)}
						{canManage && isCounted && cargo.logistics_warehouse && (
							<ConfirmAction
								label='Qabulni bekor qilish'
								variant='danger'
								size='sm'
								heading={`Qabulni bekor qilish: ${cargo.number}`}
								confirmLabel='Qabulni bekor qilish'
								successTitle='Qabul bekor qilindi'
								run={() => logisticsService.deleteCargoCount(id)}
							>
								<p>Yuk yana yo'lda bo'ladi, qaytadan sanab qabul qilinadi.</p>
							</ConfirmAction>
						)}
						{canWrite && !isCounted && cargo.logistics_warehouse && (
							<Button variant='success' size='sm' onClick={() => navigate(`/logistics/history/cargos/${id}/count`, openedFrom(`/logistics/history/cargos/${id}`))}>
								Qabul qilish
							</Button>
						)}
						{cargo.trip && (
							<Button variant='success' size='sm' onClick={() => navigate(`/logistics/history/trips/${cargo.trip}`)}>
								Reysni ko'rish
							</Button>
						)}
						{canManage && cargo.logistics_warehouse && total('stock_quantity') > 0 && (
							<Button
								variant='danger'
								size='sm'
								onClick={() => navigate(`/logistics/history/trips/create?warehouse=${cargo.logistics_warehouse}`)}
							>
								O'zbekistonga jo'natish
							</Button>
						)}
					</div>
				}
			>
				<InfoGrid
					items={[
						["Jo'natuvchi", `${cargo.consignor_name}, ${cargo.country_name}`],
						['Sana', formatDate(cargo.date)],
						['Qaysi logistika', cargo.logistics_company_name || "Yo'q"],
						['Qaysi skladiga', cargo.logistics_warehouse_name || "To'g'ri O'zbekistonga"],
						['Transport logistika', cargo.transport_company_name],
						['Fura', cargo.truck_number],
						...(cargo.rate ? ([['Kurs', formatYuanRate(cargo.rate)]] as [string, string][]) : []),
						...(cargo.note ? ([['Izoh', cargo.note]] as [string, string][]) : []),
					]}
				/>
				{canManage && Number(cargo.shortage_yuan ?? 0) > 0 && (
					<div className='mt-4 max-w-xs'>
						<Filter label="Kamomadni kim to'laydi">
							<Combobox
								value={cargo.shortage_payer ?? 'consignor'}
								onChange={handlePayer}
								options={PAYER_OPTIONS}
								disabled={payerMutation.isPending}
							/>
						</Filter>
					</div>
				)}
			</Panel>

			<Panel title='Tovarlar'>
				<div className='overflow-x-auto'>
					<Table>
						<TableHeader>
							<TableRow>
								<Th>Tovar kodi</Th>
								<Th>Bizdagi tovar</Th>
								<Th num>Chiqqan</Th>
								{hasDifference && (
									<>
										<Th num>Farq</Th>
										{showMoney && <Th num>Ayrildi</Th>}
										<Th num>Keldi</Th>
									</>
								)}
								<Th num>Skladda</Th>
								<Th num>Jo'natilgan</Th>
								{hasLost && <Th num>Yo'lda yo'qolgan</Th>}
								{showMoney && (
									<>
										<Th num>Zavod narxi</Th>
										{unitColumns.map((column) => (
											<Th key={column.key} num>
												{column.label}
											</Th>
										))}
										<Th num>1 tasi</Th>
										<Th num>Jami</Th>
									</>
								)}
							</TableRow>
						</TableHeader>
						<TableBody>
							{items.map((item) => (
								<TableRow key={item.id}>
									<Td strong>{item.code}</Td>
									<Td>{item.warehouse_name || "Bog'lanmagan"}</Td>
									<Td num>{formatCount(item.quantity)}</Td>
									{hasDifference && (
										<>
											<Td num strong>
												<Difference value={itemDifference(item)} />
											</Td>
											{showMoney && (
												<Td num strong>
													<Pair sum={item.shortage_sum} negative />
												</Td>
											)}
											<Td num>{formatCount(item.counted_quantity)}</Td>
										</>
									)}
									<Td num>{formatCount(item.stock_quantity)}</Td>
									<Td num>{formatCount(item.sent_quantity)}</Td>
									{hasLost && <Td num>{formatCount(item.lost_quantity)}</Td>}
									{showMoney && (
										<>
											<Td num>
												<Money yuan={item.price_yuan} dollar={item.price_dollar} />
											</Td>
											{unitColumns.map((column) => (
												<Td key={column.key} num>
													<Pair sum={item.unit_costs?.[column.key]} />
												</Td>
											))}
											<Td num strong>
												<Pair sum={item.unit_total} />
											</Td>
											<Td num>
												<Pair sum={item.total_sum} />
											</Td>
										</>
									)}
								</TableRow>
							))}
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={2}>Jami</Td>
								<Td num>{formatCount(total('quantity'))}</Td>
								{hasDifference && (
									<>
										<Td num>
											<Difference value={Number(cargo.counted_quantity) - Number(cargo.quantity)} />
										</Td>
										{showMoney && (
											<Td num>
												{Number(cargo.shortage_yuan ?? 0) > 0 && (
													<Money yuan={cargo.shortage_yuan} dollar={cargo.shortage_dollar} negative />
												)}
											</Td>
										)}
										<Td num>{formatCount(cargo.counted_quantity)}</Td>
									</>
								)}
								<Td num>{formatCount(total('stock_quantity'))}</Td>
								<Td num>{formatCount(total('sent_quantity'))}</Td>
								{hasLost && <Td num>{formatCount(total('lost_quantity'))}</Td>}
								{showMoney && (
									<>
										<Td colSpan={unitColumns.length + 2} />
										<Td num>
											<Money yuan={cargo.total_yuan} dollar={cargo.total_dollar} />
										</Td>
									</>
								)}
							</TableRow>
						</TableBody>
					</Table>
				</div>
			</Panel>

			{showMoney && cargo.expenses && (
				<ExpensesTable
					expenses={cargo.expenses}
					onAdd={canManage ? () => setIsAddingExpense(true) : undefined}
					manage={canManage ? { isCounted, rate } : undefined}
				/>
			)}

			{isEstimating && <EstimateModal cargo={cargo} onClose={() => setIsEstimating(false)} />}

			{isAddingExpense && (
				<ExpenseModal
					kind='cargo'
					id={id}
					number={cargo.number}
					rate={rate}
					onClose={() => setIsAddingExpense(false)}
				/>
			)}
		</>
	);
}
