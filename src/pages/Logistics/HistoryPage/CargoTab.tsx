import { FaClipboardCheck, FaEye } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Combobox, DatePicker, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { usePermissions } from '@/lib/permissions';
import { FilterCombobox, SearchInput } from '@/pages/Logistics/components/FilterFields';
import RouteFilters from '@/pages/Logistics/components/RouteFilters';
import { Filter, Filters, hasField, ListExpense, Money, Pager, StateBadge, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import HeaderActions from '@/pages/Logistics/HistoryPage/HeaderActions';
import { formatCount } from '@/pages/Logistics/money';
import { CARGO_STATES, CARGO_STATE_OPTIONS, FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useCargoListQuery } from '@/services/logistics/logistics.queries';
import type { CargoState } from '@/services/logistics/logistics.types';

export default function CargoTab() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const { isSuperAdmin } = usePermissions();
	const list = useListParams();
	const route = { company: list.get('company'), warehouse: list.get('warehouse') };
	const country = list.get('country');
	const consignor = list.get('consignor');
	const state = list.get('state');
	const search = list.get('search');
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');

	const filters = {
		logistics_company: toId(route.company),
		logistics_warehouse: toId(route.warehouse),
		country: toId(country),
		consignor: toId(consignor),
		state: (state as CargoState) || undefined,
		search: search || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
	};
	const query = useCargoListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const showMoney = hasField(rows, 'total_yuan', isSuperAdmin);

	return (
		<>
			<HeaderActions kind='cargo' filters={filters} />
			<Filters>
				<Filter label='Qaysi davlatdan'>
					<FilterCombobox source='country' value={country} onChange={(value) => list.set({ country: value })} />
				</Filter>
				<RouteFilters value={route} onChange={(value) => list.set({ ...value })} />
				<Filter label="Jo'natuvchi">
					<FilterCombobox source='consignor' value={consignor} onChange={(value) => list.set({ consignor: value })} />
				</Filter>
				<Filter label='Holati'>
					<Combobox
						value={state}
						onChange={(value) => list.set({ state: value })}
						options={CARGO_STATE_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Sanadan'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateFrom} onChange={(value) => list.set({ date_from: value })} />
				</Filter>
				<Filter label='Sanagacha'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateTo} onChange={(value) => list.set({ date_to: value })} />
				</Filter>
				<Filter label='Qidirish'>
					<SearchInput label='Yuk raqami, tovar kodi yoki fura' placeholder='Yuk, tovar kodi, fura' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Yuk</Th>
							<Th>Sana</Th>
							<Th>Jo'natuvchi</Th>
							<Th>Qaysi logistika</Th>
							<Th>Qaysi skladiga</Th>
							<Th>Fura</Th>
							<Th num>Soni</Th>
							{showMoney && (
								<>
									<Th num>Tovar</Th>
									<Th num>Xarajat</Th>
									<Th num>Jami</Th>
								</>
							)}
							<Th>Holati</Th>
							<Th className='w-px'>Amal</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={showMoney ? 12 : 9} />
						{rows.map((cargo) => (
							<TableRow key={cargo.id}>
								<Td strong>{cargo.number}</Td>
								<Td>{formatDate(cargo.date)}</Td>
								<Td>
									{cargo.consignor_name}, {cargo.country_name}
								</Td>
								<Td>{cargo.logistics_company_name || 'Skladsiz'}</Td>
								<Td strong>{cargo.logistics_warehouse_name || "To'g'ri O'zbekistonga"}</Td>
								<Td>{cargo.truck_number}</Td>
								<Td num>
									{formatCount(cargo.counted_quantity ?? cargo.quantity)}
									{Number(cargo.shortage_quantity) > 0 && (
										<div className='mt-1'>
											<Badge variant='danger'>Kamomad {formatCount(cargo.shortage_quantity)}</Badge>
										</div>
									)}
								</Td>
								{showMoney && (
									<>
										<Td num>
											<Money yuan={cargo.goods_yuan} dollar={cargo.goods_dollar} />
										</Td>
										<Td num>
											<ListExpense
												yuan={cargo.expense_yuan}
												dollar={cargo.expense_dollar}
												// Goods going straight to Uzbekistan are received, with their expenses, on the trip.
												emptyText={cargo.trip ? 'Reysda' : cargo.counted_at ? undefined : 'Qabulda yoziladi'}
											/>
										</Td>
										<Td num strong>
											<Money yuan={cargo.total_yuan} dollar={cargo.total_dollar} />
										</Td>
									</>
								)}
								<Td>
									<StateBadge state={cargo.state} styles={CARGO_STATES} label={cargo.state_display} />
									{cargo.trip_state === 'review' && (
										<div className='mt-1'>
											<Badge variant='primary'>Tasdiq kutmoqda</Badge>
										</div>
									)}
								</Td>
								<Td>
									<div className='flex gap-1.5'>
										<Button
											type='button'
											variant='primary'
											size='icon'
											title="Ko'rish"
											aria-label={`${cargo.number}: ko'rish`}
											onClick={() => navigate(`/logistics/history/cargos/${cargo.id}`)}
										>
											<FaEye />
										</Button>
										{canWrite && !cargo.counted_at && cargo.logistics_warehouse && (
											<Button
												type='button'
												variant='success'
												size='icon'
												title='Qabul qilish'
												aria-label={`${cargo.number}: qabul qilish`}
												onClick={() => navigate(`/logistics/history/cargos/${cargo.id}/count`)}
											>
												<FaClipboardCheck />
											</Button>
										)}
									</div>
								</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
		</>
	);
}
