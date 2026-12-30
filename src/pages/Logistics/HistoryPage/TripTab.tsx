import { FaClipboardCheck, FaEye } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { Button, Combobox, DatePicker, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { usePermissions } from '@/lib/permissions';
import { FilterCombobox, SearchInput } from '@/pages/Logistics/components/FilterFields';
import RouteFilters from '@/pages/Logistics/components/RouteFilters';
import { Difference } from '@/pages/Logistics/components/Difference';
import { Filter, Filters, hasField, ListExpense, Money, Pager, StateBadge, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import HeaderActions from '@/pages/Logistics/HistoryPage/HeaderActions';
import { formatCount } from '@/pages/Logistics/money';
import { FILTER_FIELD_CLASS, TRIP_STATES, TRIP_STATE_OPTIONS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useTripListQuery } from '@/services/logistics/logistics.queries';
import type { TripState } from '@/services/logistics/logistics.types';

export default function TripTab() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const { isSuperAdmin } = usePermissions();
	const list = useListParams();
	const route = { company: list.get('company'), warehouse: list.get('warehouse') };
	const typeSklad = list.get('type_sklad');
	const state = list.get('state');
	const search = list.get('search');
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');

	const filters = {
		logistics_company: toId(route.company),
		logistics_warehouse: toId(route.warehouse),
		type_sklad: toId(typeSklad),
		state: (state as TripState) || undefined,
		search: search || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
	};
	const query = useTripListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const showMoney = hasField(rows, 'expense_yuan', isSuperAdmin);

	return (
		<>
			<HeaderActions kind='trip' filters={filters} />
			<Filters>
				<RouteFilters value={route} onChange={(value) => list.set({ ...value })} />
				<Filter label='Bizning sklad'>
					<FilterCombobox source='typeSklad' value={typeSklad} onChange={(value) => list.set({ type_sklad: value })} />
				</Filter>
				<Filter label='Holati'>
					<Combobox
						value={state}
						onChange={(value) => list.set({ state: value })}
						options={TRIP_STATE_OPTIONS}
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
					<SearchInput label='Reys raqami, tovar kodi yoki fura' placeholder='Reys, tovar kodi, fura' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Reys</Th>
							<Th>Sana</Th>
							<Th>Qaysi logistikadan</Th>
							<Th>Qaysi skladidan</Th>
							<Th>Bizning sklad</Th>
							<Th>Fura</Th>
							<Th num>Jo'natilgan</Th>
							<Th num>Kelgan</Th>
							<Th num>Farq</Th>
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
						<TableStatus query={query} count={rows.length} colSpan={showMoney ? 14 : 11} empty="Reys yo'q" />
						{rows.map((trip) => (
							<TableRow key={trip.id}>
								<Td strong>{trip.number}</Td>
								<Td>{formatDate(trip.date)}</Td>
								<Td>{trip.logistics_company_name || 'Zavoddan'}</Td>
								<Td strong>{trip.logistics_warehouse_name}</Td>
								<Td>{trip.type_sklad_name}</Td>
								<Td>{trip.truck_number}</Td>
								<Td num>{formatCount(trip.quantity)}</Td>
								<Td num>{formatCount(trip.counted_quantity)}</Td>
								<Td num strong>
									<Difference value={trip.difference} />
								</Td>
								{showMoney && (
									<>
										<Td num>
											<Money yuan={trip.goods_yuan} dollar={trip.goods_dollar} />
										</Td>
										<Td num>
											<ListExpense
												yuan={trip.expense_yuan}
												dollar={trip.expense_dollar}
												emptyText={trip.state === 'road' ? 'Qabulda yoziladi' : undefined}
											/>
										</Td>
										<Td num strong>
											<Money yuan={trip.total_yuan} dollar={trip.total_dollar} />
										</Td>
									</>
								)}
								<Td>
									<StateBadge state={trip.state} styles={TRIP_STATES} label={trip.state_display} />
								</Td>
								<Td>
									<div className='flex gap-1.5'>
										<Button
											type='button'
											variant='primary'
											size='icon'
											title="Ko'rish"
											aria-label={`${trip.number}: ko'rish`}
											onClick={() => navigate(`/logistics/history/trips/${trip.id}`)}
										>
											<FaEye />
										</Button>
										{canWrite && (trip.state === 'road' || trip.state === 'review') && (
											<Button
												type='button'
												variant='success'
												size='icon'
												title={trip.state === 'road' ? 'Sanab qabul qilish' : 'Qayta sanash'}
												aria-label={`${trip.number}: ${trip.state === 'road' ? 'sanab qabul qilish' : 'qayta sanash'}`}
												onClick={() => navigate(`/logistics/history/trips/${trip.id}/count`)}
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
