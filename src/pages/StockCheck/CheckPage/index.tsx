import { useState } from 'react';
import { FaPen } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import {
	Button,
	Checkbox,
	Combobox,
	Panel,
	PanelHeaderAction,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { formatNumber } from '@/lib/number';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import {
	ConfirmModal,
	Filter,
	Filters,
	InfoGrid,
	Pager,
	PageStatus,
	TableStatus,
	Td,
	Th,
} from '@/pages/Logistics/components/shared';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { useGoBack } from '@/pages/Logistics/useGoBack';
import { useListParams } from '@/pages/Logistics/useListParams';
import { CheckNoteModal } from '@/pages/StockCheck/CheckFormModal';
import DocumentsControl from '@/pages/StockCheck/components/DocumentsControl';
import SharesTable from '@/pages/StockCheck/components/SharesTable';
import {
	CheckBadge,
	formatProgress,
	TOTALS_COLUMNS,
	TotalsCards,
	TotalsCells,
	TotalsHeads,
	TotalsSubHeads,
} from '@/pages/StockCheck/components/totals';
import {
	CHECK_LIST_PATH,
	CHECK_STATUSES,
	formatSum,
	MODEL_STATE_OPTIONS,
	MODEL_STATES,
	modelPath,
} from '@/pages/StockCheck/options';
import {
	useCheckModelListQuery,
	useCloseStockCheckMutation,
	useDeleteStockCheckMutation,
	useStockCheckQuery,
} from '@/services/stock-check/stock-check.queries';
import { stockCheckService } from '@/services/stock-check/stock-check.service';
import type { CheckModel, CheckModelState, StockCheck } from '@/services/stock-check/stock-check.types';

const ACTIONS: Record<CheckModelState, { label: string; variant: 'success' | 'primary' }> = {
	new: { label: 'Sanash', variant: 'success' },
	counting: { label: 'Davom etish', variant: 'success' },
	finished: { label: "Ko'rish", variant: 'primary' },
};

/** One stock check: its models, counted and finished one by one. */
export default function StockCheckDetailPage() {
	const id = Number(useParams().id);
	const query = useStockCheckQuery(id);
	if (!query.data) return <PageStatus query={query} backTo={CHECK_LIST_PATH} />;
	return <CheckDetail key={id} check={query.data} />;
}

function CheckDetail({ check }: { check: StockCheck }) {
	const { id } = check;
	const goBack = useGoBack(CHECK_LIST_PATH);
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const closeMutation = useCloseStockCheckMutation();
	const deleteMutation = useDeleteStockCheckMutation();
	const [dialog, setDialog] = useState<'close' | 'delete' | 'note' | null>(null);

	const isOpen = check.status === 'open';
	const canEdit = isOpen && canWrite;
	const unfinished = check.total_models - check.finished_models;

	function openDialog(next: 'close' | 'delete') {
		closeMutation.reset();
		deleteMutation.reset();
		setDialog(next);
	}

	function handleClose() {
		closeMutation.mutate(id, {
			onSuccess: () => {
				setDialog(null);
				notify({ title: 'Tekshiruv yopildi' });
			},
		});
	}

	function handleDelete() {
		deleteMutation.mutate(id, {
			onSuccess: () => {
				notify({ title: "Tekshiruv o'chirildi" });
				goBack();
			},
		});
	}

	return (
		<>
			<Panel
				title={
					<BackTitle fallback={CHECK_LIST_PATH}>
						{check.type_sklad_name}: tekshiruv № {check.number}
						<CheckBadge style={CHECK_STATUSES[check.status]} label={check.status_display} onHeader />
					</BackTitle>
				}
				actions={
					canEdit && (
						<>
							{check.can_delete && (
								<Button type='button' variant='danger' size='sm' onClick={() => openDialog('delete')}>
									O'chirish
								</Button>
							)}
							{check.finished_models > 0 && (
								<Button type='button' variant='success' size='sm' onClick={() => openDialog('close')}>
									Tekshiruvni yopish
								</Button>
							)}
						</>
					)
				}
			>
				<div className='mb-4'>
					<InfoGrid
						items={[
							['Sana', formatDate(check.date)],
							['Kim sanadi', check.created_by_name],
							...(isOpen
								? []
								: ([
										['Tugagan', formatDate(check.closed_at)],
										['Kim yopdi', check.closed_by_name],
									] as [string, string | null][])),
							['Modellar', formatProgress(check.finished_models, check.total_models)],
							[
								'Izoh',
								<span key='note' className='inline-flex items-center gap-2'>
									{check.note || "yo'q"}
									{canEdit && (
										<Button
											type='button'
											variant='white'
											size='icon'
											aria-label="Izohni o'zgartirish"
											onClick={() => setDialog('note')}
										>
											<FaPen className='text-[10px]' />
										</Button>
									)}
								</span>,
							],
						]}
					/>
				</div>
				{isOpen && <DocumentsControl checkId={id} skladName={check.type_sklad_name} readOnly={!canEdit} />}
				<TotalsCards totals={check} />
				<ModelsTable check={check} canEdit={canEdit} />
			</Panel>

			{dialog === 'note' && <CheckNoteModal check={check} onClose={() => setDialog(null)} />}
			{dialog === 'close' && (
				<ConfirmModal
					title='Tekshiruvni yopish'
					confirmLabel='Tekshiruvni yopish'
					variant='success'
					loading={closeMutation.isPending}
					error={closeMutation.error}
					onConfirm={handleClose}
					onClose={() => setDialog(null)}
				>
					{unfinished > 0
						? `${formatNumber(unfinished)} ta model sanalmagan. Ularning bazadagi soni o'zgarmaydi. `
						: ''}
					Yopilgandan keyin sanashni davom ettirib bo'lmaydi.
				</ConfirmModal>
			)}
			{dialog === 'delete' && (
				<ConfirmModal
					title="Tekshiruvni o'chirish"
					confirmLabel="O'chirish"
					loading={deleteMutation.isPending}
					error={deleteMutation.error}
					onConfirm={handleDelete}
					onClose={() => setDialog(null)}
				>
					Kiritilgan sonlar o'chadi. Bazadagi qoldiq o'zgarmaydi.
				</ConfirmModal>
			)}
		</>
	);
}

function ModelsTable({ check, canEdit }: { check: StockCheck; canEdit: boolean }) {
	const { id } = check;
	const navigate = useNavigate();
	const list = useListParams({ defaultLimit: 100 });
	const search = list.get('search');
	const state = list.get('state');
	const withEmpty = list.get('empty') === 'true';

	const filters = {
		search: search || undefined,
		state: (state as CheckModelState) || undefined,
		empty: withEmpty ? (true as const) : undefined,
	};
	const query = useCheckModelListQuery(id, { ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	// A closed check has nothing to show for the models that weren't counted.
	const canOpen = (model: CheckModel) => model.state === 'finished' || canEdit;

	return (
		<>
			<PanelHeaderAction>
				<ExportButtons
					path={String(id)}
					params={filters}
					name={`sklad-tekshiruvi-${check.number}`}
					load={stockCheckService.exportFile}
				/>
			</PanelHeaderAction>
			<Filters>
				<Filter label='Model'>
					<SearchInput label='Model' placeholder='Qidirish' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
				<Filter label='Holati'>
					<Combobox
						value={state}
						onChange={(value) => list.set({ state: value })}
						options={MODEL_STATE_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<div className='flex items-end pb-3'>
					<Checkbox
						id='empty-models'
						label="Qoldig'i yo'q modellar ham"
						checked={withEmpty}
						onCheckedChange={(checked) => list.set({ empty: checked ? 'true' : '' })}
						inline
					/>
				</div>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th rowSpan={2}>#</Th>
							<Th rowSpan={2}>Model</Th>
							<Th rowSpan={2}>Oldingi sanalgan</Th>
							<Th rowSpan={2} num>
								Sanaldi
							</Th>
							<TotalsHeads />
							<Th rowSpan={2} num className='border-l border-white/30'>
								Jami farq ($)
							</Th>
							<Th rowSpan={2}>Holati</Th>
							<Th rowSpan={2}>Harakatlar</Th>
						</TableRow>
						<TableRow>
							<TotalsSubHeads />
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={TOTALS_COLUMNS + 7} empty='Model topilmadi' />
						{rows.map((model, index) => (
							<TableRow key={model.brand}>
								<Td>{(list.page - 1) * list.limit + index + 1}</Td>
								<Td strong>{model.name}</Td>
								<Td>{formatDate(model.previous_at, 'sanalmagan')}</Td>
								<Td num>{formatProgress(model.counted_items, model.total_items)}</Td>
								<TotalsCells totals={model} />
								<Td num strong className='border-l'>
									{formatSum(model.diff_sum)}
								</Td>
								<Td>
									<CheckBadge style={MODEL_STATES[model.state]} label={model.state_display} />
								</Td>
								<Td>
									{canOpen(model) && (
										<Button
											type='button'
											variant={ACTIONS[model.state].variant}
											className='whitespace-nowrap'
											onClick={() => navigate(modelPath(id, model.brand))}
										>
											{ACTIONS[model.state].label}
										</Button>
									)}
								</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
			<SharesTable shares={query.data?.shares ?? []} linked />
		</>
	);
}
