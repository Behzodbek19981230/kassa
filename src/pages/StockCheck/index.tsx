import { useState } from 'react';
import { FaPlus } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { Button, Combobox, DatePicker, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { FilterCombobox } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, Pager, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { CreateCheckModal } from '@/pages/StockCheck/CheckFormModal';
import { CheckBadge, formatProgress, TOTALS_COLUMNS, TotalsCells, TotalsHeads, TotalsSubHeads } from '@/pages/StockCheck/components/totals';
import { CHECK_STATUS_OPTIONS, CHECK_STATUSES, checkPath, formatSum } from '@/pages/StockCheck/options';
import { useStockCheckListQuery } from '@/services/stock-check/stock-check.queries';
import { stockCheckService } from '@/services/stock-check/stock-check.service';
import type { StockCheckStatus } from '@/services/stock-check/stock-check.types';

/** "Sklad tekshiruvi": every stock count of our sklads. */
export default function StockCheckPage() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const list = useListParams();
	const sklad = list.get('type_sklad');
	const status = list.get('status');
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');
	const [creating, setCreating] = useState(false);

	const filters = {
		type_sklad: toId(sklad),
		status: (status as StockCheckStatus) || undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
	};
	const query = useStockCheckListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];

	return (
		<Panel
			title='Sklad tekshiruvi'
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					<ExportButtons path='' params={filters} name='sklad-tekshiruvi' load={stockCheckService.exportFile} />
					{canWrite && (
						<Button type='button' variant='success' size='sm' onClick={() => setCreating(true)}>
							<FaPlus className='mr-1.5' /> Yangi tekshiruv
						</Button>
					)}
				</div>
			}
		>
			<Filters>
				<Filter label='Sklad'>
					<FilterCombobox source='typeSklad' value={sklad} onChange={(value) => list.set({ type_sklad: value })} />
				</Filter>
				<Filter label='Holati'>
					<Combobox
						value={status}
						onChange={(value) => list.set({ status: value })}
						options={CHECK_STATUS_OPTIONS}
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
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th rowSpan={2}>#</Th>
							<Th rowSpan={2}>Sana</Th>
							<Th rowSpan={2}>Sklad</Th>
							<Th rowSpan={2}>Kim sanadi</Th>
							<Th rowSpan={2} num>
								Modellar
							</Th>
							<Th rowSpan={2} num>
								Sanaldi
							</Th>
							<TotalsHeads />
							<Th rowSpan={2} num className='border-l border-white/30'>
								Jami farq ($)
							</Th>
							<Th rowSpan={2}>Holati</Th>
							<Th rowSpan={2}>Izoh</Th>
							<Th rowSpan={2}>Harakatlar</Th>
						</TableRow>
						<TableRow>
							<TotalsSubHeads />
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={TOTALS_COLUMNS + 10} empty='Tekshiruv topilmadi' />
						{rows.map((check) => (
							<TableRow key={check.id}>
								<Td>{check.number}</Td>
								<Td className='whitespace-nowrap'>{formatDate(check.date)}</Td>
								<Td strong>{check.type_sklad_name}</Td>
								<Td>{check.created_by_name}</Td>
								<Td num>{formatProgress(check.finished_models, check.total_models)}</Td>
								<Td num>{formatProgress(check.counted_items, check.total_items)}</Td>
								<TotalsCells totals={check} />
								<Td num strong className='border-l'>
									{formatSum(check.diff_sum)}
								</Td>
								<Td>
									<CheckBadge style={CHECK_STATUSES[check.status]} label={check.status_display} />
								</Td>
								<Td>{check.note}</Td>
								<Td>
									<Button
										type='button'
										variant={check.status === 'open' ? 'success' : 'primary'}
										className='whitespace-nowrap'
										onClick={() => navigate(checkPath(check.id))}
									>
										{check.status === 'open' ? 'Davom etish' : "Ko'rish"}
									</Button>
								</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />

			{creating && (
				<CreateCheckModal onCreated={(check) => navigate(checkPath(check.id))} onClose={() => setCreating(false)} />
			)}
		</Panel>
	);
}
