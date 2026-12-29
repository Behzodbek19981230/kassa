import { useState } from 'react';
import { FaPlus } from 'react-icons/fa';
import { useParams } from 'react-router-dom';
import { Button, Panel, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import { InfoGrid, PageStatus } from '@/pages/Logistics/components/shared';
import { useGoBack } from '@/pages/Logistics/useGoBack';
import { useListParams } from '@/pages/Logistics/useListParams';
import DocumentsControl from '@/pages/StockCheck/components/DocumentsControl';
import SharesTable from '@/pages/StockCheck/components/SharesTable';
import { CheckBadge, TotalsCards } from '@/pages/StockCheck/components/totals';
import AddProductModal from '@/pages/StockCheck/ModelPage/AddProductModal';
import FinishModal from '@/pages/StockCheck/ModelPage/FinishModal';
import ItemsTable from '@/pages/StockCheck/ModelPage/ItemsTable';
import { checkPath, MODEL_STATES } from '@/pages/StockCheck/options';
import {
	useCheckModelResultQuery,
	useCheckModelTotalsQuery,
	useStockCheckQuery,
} from '@/services/stock-check/stock-check.queries';

/** Counting the goods of one model; once the model is finished, its result. */
export default function StockCheckModelPage() {
	const params = useParams();
	const id = Number(params.id);
	const brand = Number(params.brand);
	const backTo = checkPath(id);
	const goBack = useGoBack(backTo);
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const list = useListParams();
	const [dialog, setDialog] = useState<'add' | 'finish' | null>(null);

	const checkQuery = useStockCheckQuery(id);
	const totalsQuery = useCheckModelTotalsQuery(id, brand);
	const check = checkQuery.data;
	const totals = totalsQuery.data;
	const isFinished = totals?.model.state === 'finished';
	const { data: result } = useCheckModelResultQuery(id, brand, isFinished);

	if (!check || !totals) return <PageStatus query={checkQuery.isError ? checkQuery : totalsQuery} backTo={backTo} />;

	const { model } = totals;
	const isOpen = check.status === 'open' && !isFinished;
	const canEdit = isOpen && canWrite;

	return (
		<Panel
			title={
				<BackTitle fallback={backTo}>
					{model.name}, {check.type_sklad_name}, tekshiruv № {check.number}
					<CheckBadge style={MODEL_STATES[model.state]} label={model.state_display} onHeader />
				</BackTitle>
			}
			actions={
				canEdit && (
					<>
						<Button type='button' variant='white' size='sm' onClick={() => setDialog('add')}>
							<FaPlus className='mr-1.5' /> Tovar qo'shish
						</Button>
						<Button type='button' variant='success' size='sm' onClick={() => setDialog('finish')}>
							Modelni tugatish
						</Button>
					</>
				)
			}
		>
			{isFinished && (
				<div className='mb-4'>
					<InfoGrid
						items={[
							['Tugatdi', model.finished_by],
							['Tugagan', formatDate(model.finished_at)],
						]}
					/>
				</div>
			)}
			{isOpen && (
				<DocumentsControl checkId={id} skladName={check.type_sklad_name} brand={brand} readOnly={!canEdit} />
			)}
			<TotalsCards totals={model} />
			<ItemsTable
				// Finishing changes the columns and the default tab.
				key={`${id}-${brand}-${isFinished}`}
				checkId={id}
				brand={brand}
				fileName={`sklad-tekshiruvi-${check.number}-${model.name}`}
				totals={totals}
				canEdit={canEdit}
				isFinished={isFinished}
			/>
			{isFinished && <SharesTable shares={result?.shares ?? []} linked />}

			{dialog === 'add' && (
				<AddProductModal
					checkId={id}
					brand={brand}
					modelName={model.name}
					onAdded={(product) => {
						setDialog(null);
						list.set({ tab: '', type: '', search: product.name });
					}}
					onClose={() => setDialog(null)}
				/>
			)}
			{dialog === 'finish' && (
				<FinishModal
					checkId={id}
					model={model}
					skladName={check.type_sklad_name}
					onShowDifferences={() => {
						setDialog(null);
						list.set({ tab: 'diff', type: '', search: '' });
					}}
					onFinished={(finished) => {
						notify({
							title: `${model.name} tugadi, baza to'g'rilandi`,
							text: finished.check_closed ? 'Hamma model sanaldi, tekshiruv yopildi' : undefined,
						});
						goBack();
					}}
					onClose={() => setDialog(null)}
				/>
			)}
		</Panel>
	);
}
