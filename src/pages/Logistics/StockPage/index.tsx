import { FaPlus } from 'react-icons/fa';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import RouteFilters from '@/pages/Logistics/components/RouteFilters';
import { Filter, Filters, hasField, Pager, Pair, TableStatus, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { formatCount } from '@/pages/Logistics/money';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useLogisticsStockQuery } from '@/services/logistics/logistics.queries';

/** "Logistika skladlari": what is left in the logistics warehouses, one row per code of a cargo. */
export default function LogisticsStockPage() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const { isSuperAdmin, canManageLogistics } = usePermissions();
	const list = useListParams({ defaultLimit: 100 });
	const route = { company: list.get('company'), warehouse: list.get('warehouse') };
	const search = list.get('search');

	const filters = {
		logistics_company: toId(route.company),
		logistics_warehouse: toId(route.warehouse),
		search: search || undefined,
	};
	const query = useLogisticsStockQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const total = query.data?.total;
	const showMoney = hasField(rows, 'total_sum', isSuperAdmin);

	return (
		<Panel
			title='Logistika skladlari'
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					<ExportButtons path='stock' params={filters} name='logistika-qoldiq' />
					{canManageLogistics && canWrite && (
						<Button
							type='button'
							variant='danger'
							size='sm'
							onClick={() =>
								navigate(`/logistics/history/trips/create${route.warehouse ? `?warehouse=${route.warehouse}` : ''}`)
							}
						>
							<FaPlus className='mr-1.5' /> O'zbekistonga yuk chiqarish
						</Button>
					)}
				</div>
			}
		>
			<Filters>
				<RouteFilters value={route} onChange={(value) => list.set({ ...value })} />
				<Filter label='Tovar kodi yoki nomi'>
					<SearchInput label='Tovar kodi yoki nomi' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Tovar kodi</Th>
							<Th>Nomi</Th>
							<Th>Bizdagi tovar</Th>
							<Th>Sklad</Th>
							<Th>Yuk</Th>
							<Th num>Qoldiq</Th>
							{showMoney && (
								<>
									<Th num>O'rtacha narx</Th>
									<Th num>Jami</Th>
								</>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={showMoney ? 8 : 6} empty="Qoldiq yo'q" />
						{rows.map((row) => (
							<TableRow key={row.id}>
								<Td strong>{row.code}</Td>
								<Td>{row.name}</Td>
								<Td>{row.warehouse_name || "Bog'lanmagan"}</Td>
								<Td>{row.logistics_warehouse_name}</Td>
								<Td>
									<Link to={`/logistics/history/cargos/${row.cargo}`} className='text-ca-theme hover:underline'>
										{row.cargo_number}
									</Link>
								</Td>
								<Td num strong>
									{formatCount(row.stock_quantity)}
								</Td>
								{showMoney && (
									<>
										<Td num>
											<Pair sum={row.unit_price} digits={4} />
										</Td>
										<Td num>
											<Pair sum={row.total_sum} />
										</Td>
									</>
								)}
							</TableRow>
						))}
						{total && rows.length > 0 && (
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={5}>Jami (hamma sahifalar)</Td>
								<Td num>{formatCount(total.quantity)}</Td>
								{showMoney && (
									<>
										<Td />
										<Td num>
											<Pair sum={total.total_sum} />
										</Td>
									</>
								)}
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
		</Panel>
	);
}
