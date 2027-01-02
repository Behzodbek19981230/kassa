import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { useCurrentCompany } from '@/lib/company';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessageAsync } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import ConfirmAction from '@/pages/Logistics/components/ConfirmAction';
import { Difference } from '@/pages/Logistics/components/Difference';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import ExpenseModal from '@/pages/Logistics/components/ExpenseModal';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import {
	hasField,
	InfoGrid,
	Pair,
	PageStatus,
	StateBadge,
	Td,
	Th,
	TOTAL_ROW_CLASS,
} from '@/pages/Logistics/components/shared';
import ConfirmTripModal from '@/pages/Logistics/TripDetailPage/ConfirmTripModal';
import { formatCount, formatYuanRate, toDollarPerYuan } from '@/pages/Logistics/money';
import { TRIP_STATES } from '@/pages/Logistics/options';
import { unitCostColumns } from '@/pages/Logistics/unitCosts';
import { ENTRIES_PATH, openedFrom, TRIP_LIST_PATH } from '@/pages/Logistics/useGoBack';
import { useTripQuery } from '@/services/logistics/logistics.queries';
import { logisticsService } from '@/services/logistics/logistics.service';

export default function TripDetailPage() {
	const id = Number(useParams().id);
	const navigate = useNavigate();
	const { canWrite, yuanExchangeRate } = useCurrentCompany();
	const { canManageLogistics, canResolveLogisticsShortage, isSuperAdmin } = usePermissions();
	const { notify } = useNotification();
	const [isReporting, setIsReporting] = useState(false);
	const canManage = canManageLogistics && canWrite;
	const query = useTripQuery(id);
	const [isAddingExpense, setIsAddingExpense] = useState(false);
	const [isConfirming, setIsConfirming] = useState(false);

	const trip = query.data;
	if (!trip) return <PageStatus query={query} backTo={TRIP_LIST_PATH} />;

	const { items } = trip;
	const isCounted = trip.state !== 'road';
	const isReview = trip.state === 'review';
	const isConfirmed = isCounted && !isReview;
	const rate = toDollarPerYuan(yuanExchangeRate?.dollar_per_yuan ?? trip.rate);
	// Customs counted per kg is not added by hand; nor is it before the goods are counted.
	const noCustoms = trip.counted_at === null || (trip.expenses ?? []).some((expense) => expense.per_kg);

	async function openReport() {
		const tab = openPendingTab();
		setIsReporting(true);
		try {
			loadBlobIntoTab(await logisticsService.tripEstimatePdf(id), tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "Faylni yuklab bo'lmadi") });
		} finally {
			setIsReporting(false);
		}
	}

	const countPath = `/logistics/history/trips/${id}/count`;
	const openCount = () => navigate(countPath, openedFrom(`/logistics/history/trips/${id}`));
	// Goods that came straight from the factory are edited and deleted through their cargo.
	const editPath = trip.cargo ? `/logistics/history/cargos/${trip.cargo}/edit` : `/logistics/history/trips/${id}/edit`;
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
						{isSuperAdmin && (
							<Button variant='purple' size='sm' loading={isReporting} onClick={openReport}>
								Umumiy hisobot PDF
							</Button>
						)}
						{trip.cargo && (
							<Button variant='white' size='sm' onClick={() => navigate(`/logistics/history/cargos/${trip.cargo}`)}>
								Yukni ko'rish
							</Button>
						)}
						{canWrite && !isCounted && (
							<Button variant='success' size='sm' onClick={openCount}>
								Sanab qabul qilish
							</Button>
						)}
						{canManage && isReview && (
							<Button variant='success' size='sm' onClick={() => setIsConfirming(true)}>
								Tasdiqlash
							</Button>
						)}
						{canWrite && isReview && (
							<Button variant='white' size='sm' onClick={openCount}>
								Qayta sanash
							</Button>
						)}
						{canManage && isReview && (
							<ConfirmAction
								label="Sanoqni o'chirish"
								variant='danger'
								size='sm'
								heading={`Sanoqni o'chirish: ${trip.number}`}
								confirmLabel="O'chirish"
								successTitle="Sanoq o'chirildi"
								run={() => logisticsService.deleteTripCount(id)}
							>
								<p>Reys yana yo'lda bo'ladi, qaytadan sanaladi.</p>
							</ConfirmAction>
						)}
						{canManage && !isConfirmed && (
							<>
								<Button variant='warning' size='sm' onClick={() => navigate(editPath, openedFrom(`/logistics/history/trips/${id}`))}>
									Tahrirlash
								</Button>
								<ConfirmAction
									label="O'chirish"
									variant='danger'
									size='sm'
									heading={`Reysni o'chirish: ${trip.number}`}
									confirmLabel="O'chirish"
									successTitle="Reys o'chirildi"
									run={() => (trip.cargo ? logisticsService.deleteCargo(trip.cargo) : logisticsService.deleteTrip(id))}
									onDone={() => navigate(TRIP_LIST_PATH, { replace: true })}
								>
									<p>
										{trip.cargo
											? "Bu reys zavoddan to'g'ri kelgan: uning yuki ham o'chiriladi."
											: "Tovar logistika skladiga qaytadi."}
									</p>
								</ConfirmAction>
							</>
						)}
						{canManage && isConfirmed && (
							<ConfirmAction
								label='Tasdiqni bekor qilish'
								variant='danger'
								size='sm'
								heading={`Tasdiqni bekor qilish: ${trip.number}`}
								confirmLabel='Tasdiqni bekor qilish'
								successTitle='Tasdiq bekor qilindi'
								run={() => logisticsService.unconfirmTrip(id)}
							>
								<p>
									Tovar skladdan chiqadi va sotuvdan yopiladi. Asl narx kirimdan oldingisiga qaytadi. Sanoq saqlanib
									qoladi.
								</p>
							</ConfirmAction>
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
						...(trip.review_at ? ([['Sanalgan', formatDateTime(trip.review_at)]] as [string, string][]) : []),
						...(trip.counted_by_name ? ([['Sanagan', trip.counted_by_name]] as [string, string][]) : []),
						...(trip.counted_at ? ([['Skladga kirgan', formatDateTime(trip.counted_at)]] as [string, string][]) : []),
						...(trip.confirmed_by_name ? ([['Tasdiqlagan', trip.confirmed_by_name]] as [string, string][]) : []),
						...(trip.rate ? ([['Kurs', formatYuanRate(trip.rate)]] as [string, string][]) : []),
						...(trip.note ? ([['Izoh', trip.note]] as [string, string][]) : []),
					]}
				/>
			</Panel>

			<Panel title='Tovarlar'>
				{isReview && (
					<p className='mb-3 text-xs font-semibold text-ca-heading'>
						Sanoq Super Admin tasdiqlashini kutmoqda, tovar hali skladga kirmagan.
						{showMoney && " Asl narxlar jo'natilgan son bo'yicha ko'rsatilgan."}
					</p>
				)}
				<div className='overflow-x-auto'>
					<Table>
						<TableHeader>
							<TableRow>
								<Th>Tovar kodi</Th>
								<Th>Bizdagi tovar</Th>
								<Th num>Jo'natilgan</Th>
								{isCounted && (
									<>
										<Th num>Sanaldi</Th>
										<Th num>Farq</Th>
										{isConfirmed && (
											<>
												<Th>Farq natijasi</Th>
												<Th num>Skladga kirdi</Th>
											</>
										)}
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
									<Td strong>{codeLabel(item)}</Td>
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
											{isConfirmed && (
												<>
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
																	key={resolution.id}
																	className='flex items-center gap-1.5'
																	title={[
																		resolution.created_by_name,
																		formatDateTime(resolution.created_time),
																		resolution.note,
																	]
																		.filter(Boolean)
																		.join(', ')}
																>
																	{resolution.reason_display} {formatCount(resolution.quantity)}
																	{canManage && (
																		<ConfirmAction
																			label='Bekor qilish'
																			variant='white'
																			size='xs'
																			heading={`${codeLabel(item)}: ${resolution.reason_display}`}
																			confirmLabel='Sababni bekor qilish'
																			successTitle='Sabab bekor qilindi'
																			run={() => logisticsService.deleteResolution(resolution.id)}
																		>
																			<p>
																				{formatCount(resolution.quantity)} ta farq yana "Kutayotganlar" ro'yxatiga qaytadi, boshqa
																				sabab tanlash mumkin.
																			</p>
																		</ConfirmAction>
																	)}
																</span>
															))}
														</div>
													</Td>
													<Td num strong>
														{formatCount(item.entered_quantity)}
													</Td>
												</>
											)}
										</>
									)}
									{unitColumns.map((column) => (
										<Td key={column.key} num>
											<Pair sum={item.unit_costs?.[column.key]} />
										</Td>
									))}
									{showMoney && (
										<>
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
								{isCounted && (
									<>
										<Td num>{formatCount(total('counted_quantity'))}</Td>
										<Td num>
											<Difference value={trip.difference} />
										</Td>
										{isConfirmed && (
											<>
												<Td />
												<Td num>{formatCount(total('entered_quantity'))}</Td>
											</>
										)}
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
				<ExpensesTable
					expenses={trip.expenses}
					onAdd={canManage ? () => setIsAddingExpense(true) : undefined}
					manage={
						canManage
							? {
									isCounted: trip.counted_at !== null,
									rate,
									trip: { items, byCounted: trip.cargo !== null, noCustoms },
								}
							: undefined
					}
				/>
			)}

			{isConfirming && isReview && <ConfirmTripModal trip={trip} onClose={() => setIsConfirming(false)} />}

			{isAddingExpense && (
				<ExpenseModal
					kind='trip'
					id={id}
					number={trip.number}
					rate={rate}
					noCustoms={noCustoms}
					onClose={() => setIsAddingExpense(false)}
				/>
			)}
		</>
	);
}
