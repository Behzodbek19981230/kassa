import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Combobox, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import ExpenseModal from '@/pages/Logistics/components/ExpenseModal';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import { Difference } from '@/pages/Logistics/components/Difference';
import {
	ConfirmModal,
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
import { formatCount, toDollarPerYuan } from '@/pages/Logistics/money';
import { CARGO_STATES, PAYER_OPTIONS } from '@/pages/Logistics/options';
import { CARGO_LIST_PATH, openedFrom, useGoBack } from '@/pages/Logistics/useGoBack';
import { useCargoQuery, useDeleteCargoMutation, useSetShortagePayerMutation } from '@/services/logistics/logistics.queries';
import type { CargoItem, ShortagePayer } from '@/services/logistics/logistics.types';

export default function CargoDetailPage() {
	const id = Number(useParams().id);
	const navigate = useNavigate();
	const goBack = useGoBack(CARGO_LIST_PATH);
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canManageLogistics } = usePermissions();
	const canManage = canManageLogistics && canWrite;
	const query = useCargoQuery(id);
	const payerMutation = useSetShortagePayerMutation();
	const deleteMutation = useDeleteCargoMutation();
	const [modal, setModal] = useState<'expense' | 'delete' | null>(null);

	const cargo = query.data;
	if (!cargo) return <PageStatus query={query} backTo={CARGO_LIST_PATH} />;

	const { items } = cargo;
	const total = (key: 'quantity' | 'stock_quantity' | 'sent_quantity' | 'lost_quantity') =>
		items.reduce((sum, item) => sum + Number(item[key]), 0);
	const isCounted = cargo.counted_at !== null;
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
					</BackTitle>
				}
				actions={
					<div className='flex flex-wrap justify-end gap-2'>
						<ExportButtons path={`cargo/${id}`} name={`yuk-${cargo.number}`} />
						{canManage && !isCounted && (
							<>
								<Button variant='warning' size='sm' onClick={() => navigate(`/logistics/history/cargos/${id}/edit`, openedFrom(`/logistics/history/cargos/${id}`))}>
									Tahrirlash
								</Button>
								<Button variant='danger' size='sm' onClick={() => setModal('delete')}>
									O'chirish
								</Button>
							</>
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
						...(cargo.rate ? ([['Kurs', `1 ¥ = ${toDollarPerYuan(cargo.rate).toFixed(4)} $`]] as [string, string][]) : []),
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
								<Th>Zavod kodi</Th>
								<Th>Nomi</Th>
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
									<Td>{item.name}</Td>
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
								<Td colSpan={3}>Jami</Td>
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
				<ExpensesTable expenses={cargo.expenses} onAdd={canManage ? () => setModal('expense') : undefined} />
			)}

			{modal === 'expense' && (
				<ExpenseModal
					kind='cargo'
					id={id}
					number={cargo.number}
					rate={toDollarPerYuan(cargo.rate)}
					onClose={() => setModal(null)}
				/>
			)}
			{modal === 'delete' && (
				<ConfirmModal
					title="Yukni o'chirish"
					confirmLabel="O'chirish"
					loading={deleteMutation.isPending}
					error={deleteMutation.error}
					onClose={() => setModal(null)}
					onConfirm={() =>
						deleteMutation.mutate(id, {
							onSuccess: () => {
								notify({ title: "Yuk o'chirildi" });
								// The previous page may be this cargo's own trip, which is deleted with it.
								if (cargo.trip) navigate(CARGO_LIST_PATH, { replace: true });
								else goBack();
							},
						})
					}
				>
					{cargo.number} yukini o'chirmoqchimisiz?
				</ConfirmModal>
			)}
		</>
	);
}
