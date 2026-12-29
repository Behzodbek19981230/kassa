import { type ReactNode, useState } from 'react';
import { Button, Combobox, FixedTable, PanelHeaderAction, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Difference } from '@/pages/Logistics/components/Difference';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, Pager, TableStatus, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { useListParams } from '@/pages/Logistics/useListParams';
import ItemRow from '@/pages/StockCheck/ModelPage/ItemRow';
import MovementModal from '@/pages/StockCheck/ModelPage/MovementModal';
import SharesModal from '@/pages/StockCheck/ModelPage/SharesModal';
import { formatSum } from '@/pages/StockCheck/options';
import { useCheckItemListQuery } from '@/services/stock-check/stock-check.queries';
import { stockCheckService } from '@/services/stock-check/stock-check.service';
import type { CheckItem, CheckItemListResponse, CheckItemTab } from '@/services/stock-check/stock-check.types';

/** #, nomi, o'lchami, tip, bazada, band, bo'lishi kerak, sanaldi, farq, farq $, sababi, kim zimmasida, izoh */
const EDIT_COLUMN_WIDTHS = [36, 85, 68, 75, 62, 50, 108, 125, 58, 85, 170, 140, 118];

/** "all" stands in the URL only where another tab is the default. */
type Tab = 'all' | CheckItemTab;

/** Whether a row shown on the tab no longer belongs to it, after what was entered. */
function hasLeftTab(item: CheckItem, tab: Tab) {
	if (tab === 'uncounted') return item.counted !== null;
	if (tab === 'diff') return item.counted === null || !item.diff;
	return false;
}

/** Only an editable table changes under the user's hands; a finished one fits its columns to the content. */
const ItemsLayout = ({ widths, children }: { widths?: number[]; children: ReactNode }) =>
	widths ? <FixedTable widths={widths}>{children}</FixedTable> : <Table>{children}</Table>;

interface ItemsTableProps {
	checkId: number;
	brand: number;
	fileName: string;
	totals: Pick<CheckItemListResponse, 'model' | 'tabs' | 'types'>;
	canEdit: boolean;
	isFinished: boolean;
}

export default function ItemsTable({ checkId, brand, fileName, totals, canEdit, isFinished }: ItemsTableProps) {
	const list = useListParams();
	const defaultTab: Tab = isFinished ? 'diff' : 'all';
	const tab = (list.get('tab') as Tab) || defaultTab;
	const search = list.get('search');
	const type = list.get('type');
	const [movementOf, setMovementOf] = useState<number | null>(null);
	const [sharing, setSharing] = useState<CheckItem | null>(null);

	const filters = {
		tab: tab === 'all' ? undefined : tab,
		search: search || undefined,
		type: type || undefined,
	};
	const query = useCheckItemListQuery(checkId, brand, { ...filters, page: list.page, limit: list.limit }, true);
	const rows = query.data?.results ?? [];
	const { model, tabs } = totals;

	const tabItems: [Tab, string][] = isFinished
		? [
				['diff', `Farq bor ${formatNumber(tabs.diff)}`],
				['all', `Hammasi ${formatNumber(tabs.all)}`],
			]
		: [
				['all', `Hammasi ${formatNumber(tabs.all)}`],
				['uncounted', `Sanalmagan ${formatNumber(tabs.uncounted)}`],
				['diff', `Farq bor ${formatNumber(tabs.diff)}`],
			];

	/**
	 * Rows stay on the screen after they are counted, but the backend has already moved the following ones up in their
	 * place. The next rows of a tab are therefore on the same page.
	 */
	function handlePage(page: number) {
		const left = rows.filter((item) => hasLeftTab(item, tab)).length;
		if (page !== list.page + 1 || left === 0) return list.setPage(page);
		const remaining = (query.data?.pagination.total ?? 0) - left;
		const target = Math.min(list.page, Math.max(1, Math.ceil(remaining / list.limit)));
		if (target === list.page) void query.refetch();
		else list.setPage(target);
	}

	return (
		<>
			<PanelHeaderAction>
				<ExportButtons
					path={`${checkId}/model/${brand}`}
					params={filters}
					name={fileName}
					load={stockCheckService.exportFile}
				/>
			</PanelHeaderAction>

			<div className='mb-3 flex flex-wrap gap-1.5' role='tablist'>
				{tabItems.map(([value, label]) => (
					<Button
						key={value}
						type='button'
						role='tab'
						aria-selected={tab === value}
						variant={tab === value ? 'theme' : 'white'}
						onClick={() => list.set({ tab: value === defaultTab ? '' : value })}
					>
						{label}
					</Button>
				))}
			</div>
			<Filters>
				<Filter label='Qidirish'>
					<SearchInput
						label="Nomi yoki o'lchami"
						placeholder="Nomi yoki o'lchami"
						value={search}
						onChange={(value) => list.set({ search: value })}
					/>
				</Filter>
				<Filter label='Tip'>
					<Combobox
						value={type}
						onChange={(value) => list.set({ type: value })}
						options={totals.types.map((name) => ({ value: name, label: name }))}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<ItemsLayout widths={canEdit && !isFinished ? EDIT_COLUMN_WIDTHS : undefined}>
					<TableHeader>
						<TableRow>
							<Th>#</Th>
							<Th>Nomi</Th>
							<Th>O'lchami</Th>
							<Th>Tip</Th>
							<Th num>{isFinished ? 'Bazada edi' : 'Bazada'}</Th>
							<Th num>Band</Th>
							<Th num>Bo'lishi kerak</Th>
							<Th num>Sanaldi</Th>
							<Th num>Farq</Th>
							<Th num>Farq ($)</Th>
							<Th>Sababi</Th>
							<Th>Kim zimmasida</Th>
							<Th>Izoh</Th>
							{isFinished && <Th num>Baza to'g'rilandi</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={isFinished ? 14 : 13} empty='Tovar topilmadi' />
						{rows.map((item, index) => (
							<ItemRow
								key={item.sklad_product}
								checkId={checkId}
								brand={brand}
								item={item}
								index={(list.page - 1) * list.limit + index + 1}
								canEdit={canEdit}
								isFinished={isFinished}
								onMovement={() => setMovementOf(item.sklad_product)}
								onShares={() => setSharing(item)}
							/>
						))}
						<TableRow className={TOTAL_ROW_CLASS}>
							<Td colSpan={8}>Jami farq</Td>
							<Td num>
								<Difference value={model.lost_count + model.extra_count + model.error_count} />
							</Td>
							<Td num>{formatSum(model.diff_sum)}</Td>
							<Td colSpan={isFinished ? 4 : 3} />
						</TableRow>
					</TableBody>
				</ItemsLayout>
			</div>
			<Pager
				meta={query.data?.pagination}
				page={list.page}
				limit={list.limit}
				onPage={handlePage}
				onLimit={list.setLimit}
			/>

			{movementOf !== null && (
				<MovementModal checkId={checkId} skladProduct={movementOf} onClose={() => setMovementOf(null)} />
			)}
			{sharing && <SharesModal checkId={checkId} brand={brand} item={sharing} onClose={() => setSharing(null)} />}
		</>
	);
}
