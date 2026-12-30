import { Link } from 'react-router-dom';
import { DatePicker, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, Money, Pager, TableStatus, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { useListParams } from '@/pages/Logistics/useListParams';
import { useAdjustmentListQuery } from '@/services/logistics/logistics.queries';

/** Red for a loss, green for money back. */
const tone = (dollar: string) => cn(Number(dollar) > 0 && 'text-ca-red', Number(dollar) < 0 && 'text-ca-green');

/** "Logistika tuzatishi": expense differences of goods already sold or lost, which no order's profit contains. */
export default function LogisticsAdjustmentsPage() {
	const list = useListParams();
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');
	const search = list.get('search');

	const filters = {
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
		search: search || undefined,
	};
	const query = useAdjustmentListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const total = query.data?.total?.amount_sum;

	return (
		<Panel
			title='Logistika tuzatishi'
			actions={<ExportButtons path='adjustment' params={filters} name='logistika-tuzatishi' />}
		>
			<p className='mb-3 text-xs'>
				Sotilib yoki yo'qolib ketgan tovarga keyin tushgan xarajat farqi. Bu pul buyurtmalar foydasida yo'q: davrning
				haqiqiy foydasi = buyurtmalar foydasi − quyidagi jami. <span className='text-ca-red'>Musbat: zarar</span>,{' '}
				<span className='text-ca-green'>manfiy: qaytgan pul</span>.
			</p>
			<Filters>
				<Filter label='Sanadan'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateFrom} onChange={(value) => list.set({ date_from: value })} />
				</Filter>
				<Filter label='Sanagacha'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateTo} onChange={(value) => list.set({ date_to: value })} />
				</Filter>
				<Filter label='Qidirish'>
					<SearchInput label='Yuk yoki reys raqami' placeholder='Yuk yoki reys' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Sana</Th>
							<Th>Hujjat</Th>
							<Th>Kim</Th>
							<Th num>Summa</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={4} empty="Tuzatish yo'q" />
						{rows.map((row) => (
							<TableRow key={row.id}>
								<Td>{formatDate(row.date)}</Td>
								<Td strong>
									<Link
										to={row.trip ? `/logistics/history/trips/${row.trip}` : `/logistics/history/cargos/${row.cargo}`}
										className='text-ca-theme hover:underline'
									>
										{row.document}
									</Link>
								</Td>
								<Td>{row.created_by_name}</Td>
								<Td num strong className={tone(row.amount_dollar)}>
									<Money yuan={row.amount_yuan} dollar={row.amount_dollar} />
								</Td>
							</TableRow>
						))}
						{rows.length > 0 && total && (
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={3}>Jami (hamma sahifalar)</Td>
								<Td num className={cn(tone(total.dollar), Number(total.dollar) > 0 && '!text-ca-red', Number(total.dollar) < 0 && '!text-ca-green')}>
									<Money yuan={total.yuan} dollar={total.dollar} />
								</Td>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
		</Panel>
	);
}
