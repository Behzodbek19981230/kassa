import { Link, useNavigate } from 'react-router-dom';
import { Button, Combobox, DatePicker, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatDate } from '@/lib/date';
import { usePermissions } from '@/lib/permissions';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { FilterCombobox, SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, hasField, Money, Pager, Pair, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { formatCount, formatDollar } from '@/pages/Logistics/money';
import { ENTRY_BASIS_OPTIONS, FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useEntryListQuery } from '@/services/logistics/logistics.queries';
import type { EntryBasis } from '@/services/logistics/logistics.types';

/** Nothing for a cost that didn't exist yet. */
const cost = (value: string | null | undefined) => (value ? formatDollar(value) : '—');

export default function EntriesPanel() {
	const navigate = useNavigate();
	const { isSuperAdmin } = usePermissions();
	const list = useListParams();
	const product = list.get('product');
	const typeSklad = list.get('type_sklad');
	const basis = list.get('basis');
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');
	const search = list.get('search');

	const filters = {
		warehouse: toId(product),
		type_sklad: toId(typeSklad),
		basis: (basis as EntryBasis) || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
		search: search || undefined,
	};
	const query = useEntryListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const showMoney = hasField(rows, 'amount_yuan', isSuperAdmin);

	return (
		<Panel
			title='Kirimlar tarixi'
			actions={<ExportButtons path='entry' params={filters} name='logistika-kirimlar' />}
		>
			<Filters>
				<Filter label='Bizdagi tovar'>
					<FilterCombobox source='product' value={product} onChange={(value) => list.set({ product: value })} wrapOptions />
				</Filter>
				<Filter label='Bizning sklad'>
					<FilterCombobox source='typeSklad' value={typeSklad} onChange={(value) => list.set({ type_sklad: value })} />
				</Filter>
				<Filter label='Asosi'>
					<Combobox
						value={basis}
						onChange={(value) => list.set({ basis: value })}
						options={ENTRY_BASIS_OPTIONS}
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
					<SearchInput label='Tovar kodi yoki reys' placeholder='Tovar kodi, reys' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Sana</Th>
							<Th>Reys</Th>
							<Th>Tovar kodi</Th>
							<Th>Bizdagi tovar</Th>
							<Th>Sklad</Th>
							<Th>Asosi</Th>
							<Th num>Soni</Th>
							{showMoney && (
								<>
									<Th num>Kirim narxi</Th>
									<Th num>Summa</Th>
									<Th num>Oldingi asl narx</Th>
									<Th num>Yangi asl narx</Th>
									<Th>Amal</Th>
								</>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={showMoney ? 12 : 7} empty="Kirim yo'q" />
						{rows.map((row) => (
							<TableRow key={row.id}>
								<Td>{formatDate(row.date)}</Td>
								<Td>
									<Link to={`/logistics/history/trips/${row.trip}`} className='text-ca-theme hover:underline'>
										{row.trip_number}
									</Link>
								</Td>
								<Td strong>{codeLabel(row)}</Td>
								<Td>{row.warehouse_name}</Td>
								<Td>{row.type_sklad_name}</Td>
								<Td>{row.basis_display}</Td>
								<Td num>{formatCount(row.quantity)}</Td>
								{showMoney && (
									<>
										<Td num>
											<Pair sum={row.unit_price} />
										</Td>
										<Td num>
											<Money yuan={row.amount_yuan} dollar={row.amount_dollar} />
										</Td>
										<Td num>{cost(row.old_cost_dollar)}</Td>
										<Td num strong>
											{cost(row.new_cost_dollar)}
										</Td>
										<Td>
											<Button
												variant='primary'
												className='whitespace-nowrap'
												onClick={() => navigate(`/logistics/entries/cost/${row.warehouse}`)}
											>
												Qanday chiqdi?
											</Button>
										</Td>
									</>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
		</Panel>
	);
}
