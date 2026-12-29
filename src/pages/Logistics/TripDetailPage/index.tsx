import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate, formatDateTime } from '@/lib/date';
import { usePermissions } from '@/lib/permissions';
import { Difference } from '@/pages/Logistics/components/Difference';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import ExpenseModal from '@/pages/Logistics/components/ExpenseModal';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import {
	ConfirmModal,
	hasField,
	InfoGrid,
	Pair,
	PageStatus,
	StateBadge,
	Td,
	Th,
	TOTAL_ROW_CLASS,
} from '@/pages/Logistics/components/shared';
import { formatCount, toDollarPerYuan } from '@/pages/Logistics/money';
import { TRIP_STATES } from '@/pages/Logistics/options';
import { unitCostColumns } from '@/pages/Logistics/unitCosts';
import { ENTRIES_PATH, openedFrom, TRIP_LIST_PATH, useGoBack } from '@/pages/Logistics/useGoBack';
import { useDeleteTripMutation, useTripQuery } from '@/services/logistics/logistics.queries';

export default function TripDetailPage() {
	const id = Number(useParams().id);
	const navigate = useNavigate();
	const goBack = useGoBack(TRIP_LIST_PATH);
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canManageLogistics, canResolveLogisticsShortage } = usePermissions();
	const canManage = canManageLogistics && canWrite;
	const query = useTripQuery(id);
	const deleteMutation = useDeleteTripMutation();
	const [modal, setModal] = useState<'expense' | 'delete' | null>(null);

	const trip = query.data;
	if (!trip) return <PageStatus query={query} backTo={TRIP_LIST_PATH} />;

	const { items } = trip;
	const isCounted = trip.state !== 'road';
	const showMoney = hasField(items, 'unit_total', false);
	const unitColumns = showMoney ? unitCostColumns(items) : [];
	const total = (key: 'quantity' | 'counted_quantity' | 'entered_quantity') =>
		items.reduce((sum, item) => sum + Number(item[key] ?? 0), 0);
	const totalSum = (currency: 'yuan' | 'dollar') =>
		String(items.reduce((sum, item) => sum + Number(item.total_sum?.[currency] ?? 0), 0));

	return (
		<>
			<Panel
				title={
					<BackTitle fallback={TRIP_LIST_PATH}>
						Reys {trip.number} <StateBadge state={trip.state} styles={TRIP_STATES} label={trip.state_display} onHeader />
					</BackTitle>
				}
				actions={
					<div className='flex flex-wrap justify-end gap-2'>
						<ExportButtons path={`trip/${id}`} name={`reys-${trip.number}`} />
						{canManage && !isCounted && (
							<Button
								variant='warning'
								size='sm'
								onClick={() =>
									navigate(
										trip.cargo ? `/logistics/history/cargos/${trip.cargo}/edit` : `/logistics/history/trips/${id}/edit`,
										openedFrom(`/logistics/history/trips/${id}`),
									)
								}
							>
								Tahrirlash
							</Button>
						)}
						{canManage && !isCounted && !trip.cargo && (
							<Button variant='danger' size='sm' onClick={() => setModal('delete')}>
								O'chirish
							</Button>
						)}
						{trip.cargo && (
							<Button variant='white' size='sm' onClick={() => navigate(`/logistics/history/cargos/${trip.cargo}`)}>
								Yukni ko'rish
							</Button>
						)}
						{canWrite && !isCounted && (
							<Button variant='success' size='sm' onClick={() => navigate(`/logistics/history/trips/${id}/count`, openedFrom(`/logistics/history/trips/${id}`))}>
								Sanab qabul qilish
							</Button>
						)}
						{canWrite && canResolveLogisticsShortage && trip.state === 'waiting' && (
							<Button variant='danger' size='sm' onClick={() => navigate(`${ENTRIES_PATH}?trip=${id}`, openedFrom(`/logistics/history/trips/${id}`))}>
								Sababini kiritish
							</Button>
						)}
					</div>
				}
			>
				<InfoGrid
					items={[
						['Qaysi logistikadan', trip.logistics_company_name || 'Zavoddan'],
						['Qaysi skladidan', trip.logistics_warehouse_name || "Yo'q"],
						['Bizning sklad', trip.type_sklad_name],
						['Transport logistika', trip.transport_company_name],
						['Fura', trip.truck_number],
						["Jo'natilgan sana", formatDate(trip.date)],
						...(trip.driver_phone ? ([['Haydovchi telefoni', trip.driver_phone]] as [string, string][]) : []),
						...(trip.counted_at ? ([['Sanalgan', formatDateTime(trip.counted_at)]] as [string, string][]) : []),
						...(trip.rate ? ([['Kurs', `1 ¥ = ${toDollarPerYuan(trip.rate).toFixed(4)} $`]] as [string, string][]) : []),
						...(trip.note ? ([['Izoh', trip.note]] as [string, string][]) : []),
					]}
				/>
			</Panel>

			<Panel title='Tovarlar'>
				<div className='overflow-x-auto'>
					<Table>
						<TableHeader>
							<TableRow>
								<Th>Zavod kodi</Th>
								<Th>Nomi</Th>
								<Th>Bizdagi tovar</Th>
								<Th num>Jo'natilgan</Th>
								{isCounted && (
									<>
										<Th num>Sanaldi</Th>
										<Th num>Farq</Th>
										<Th>Farq natijasi</Th>
										<Th num>Skladga kirdi</Th>
									</>
								)}
								{unitColumns.map((column) => (
									<Th key={column.key} num>
										{column.key === 'goods' ? 'Skladdan narxi' : column.label}
									</Th>
								))}
								{showMoney && (
									<>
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
									<Td>{item.name}</Td>
									<Td>{item.warehouse_name || "Bog'lanmagan"}</Td>
									<Td num>{formatCount(item.quantity)}</Td>
									{isCounted && (
										<>
											<Td num strong>
												{formatCount(item.counted_quantity)}
											</Td>
											<Td num strong>
												<Difference value={item.difference} />
											</Td>
											<Td>
												<div className='flex flex-col items-start gap-1'>
													{Number(item.waiting_quantity) > 0 && (
														<Badge variant='danger'>Kutmoqda {formatCount(item.waiting_quantity)}</Badge>
													)}
													{Number(item.surplus_quantity) > 0 && (
														<Badge variant='danger'>Ortiqcha {formatCount(item.surplus_quantity)}</Badge>
													)}
													{(item.resolutions ?? []).map((resolution) => (
														<span
															key={`${resolution.created_time}-${resolution.reason_display}-${resolution.quantity}`}
															title={[
																resolution.created_by_name,
																formatDateTime(resolution.created_time),
																resolution.note,
															]
																.filter(Boolean)
																.join(', ')}
														>
															{resolution.reason_display} {formatCount(resolution.quantity)}
														</span>
													))}
												</div>
											</Td>
											<Td num strong>
												{formatCount(item.entered_quantity)}
											</Td>
										</>
									)}
									{unitColumns.map((column) => (
										<Td key={column.key} num>
											<Pair sum={item.unit_costs?.[column.key]} digits={4} />
										</Td>
									))}
									{showMoney && (
										<>
											<Td num strong>
												<Pair sum={item.unit_total} digits={4} />
											</Td>
											<Td num>
												<Pair sum={item.total_sum} />
											</Td>
										</>
									)}
								</TableRow>
							))}
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={3}>Jami</Td>
								<Td num>{formatCount(total('quantity'))}</Td>
								{isCounted && (
									<>
										<Td num>{formatCount(total('counted_quantity'))}</Td>
										<Td num>
											<Difference value={trip.difference} />
										</Td>
										<Td />
										<Td num>{formatCount(total('entered_quantity'))}</Td>
									</>
								)}
								{showMoney && (
									<>
										<Td colSpan={unitColumns.length + 1} />
										<Td num>
											<Pair sum={{ yuan: totalSum('yuan'), dollar: totalSum('dollar') }} />
										</Td>
									</>
								)}
							</TableRow>
						</TableBody>
					</Table>
				</div>
			</Panel>

			{showMoney && trip.expenses && (
				<ExpensesTable expenses={trip.expenses} onAdd={canManage ? () => setModal('expense') : undefined} />
			)}

			{modal === 'expense' && (
				<ExpenseModal
					kind='trip'
					id={id}
					number={trip.number}
					rate={toDollarPerYuan(trip.rate)}
					onClose={() => setModal(null)}
				/>
			)}
			{modal === 'delete' && (
				<ConfirmModal
					title="Reysni o'chirish"
					confirmLabel="O'chirish"
					loading={deleteMutation.isPending}
					error={deleteMutation.error}
					onClose={() => setModal(null)}
					onConfirm={() =>
						deleteMutation.mutate(id, {
							onSuccess: () => {
								notify({ title: "Reys o'chirildi" });
								goBack();
							},
						})
					}
				>
					{trip.number} reysini o'chirmoqchimisiz?
				</ConfirmModal>
			)}
		</>
	);
}
