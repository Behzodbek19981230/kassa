import { isAxiosError } from 'axios';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Table,
	TableBody,
	TableHeader,
	TableRow,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { Difference } from '@/pages/Logistics/components/Difference';
import { FormError, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import SharesTable from '@/pages/StockCheck/components/SharesTable';
import { formatProgress, TotalsRows } from '@/pages/StockCheck/components/totals';
import { formatSum } from '@/pages/StockCheck/options';
import {
	useCheckModelResultQuery,
	useFinishModelMutation,
	useIsSavingItems,
} from '@/services/stock-check/stock-check.queries';
import type { CheckModel, CheckModelResult, CheckProblem } from '@/services/stock-check/stock-check.types';

/** A refused finish names the goods it is about: `{"items": [{"product", "code", "message"}]}`. */
function refusedItems(err: unknown): CheckProblem[] {
	const items: unknown = isAxiosError(err) ? err.response?.data?.items : undefined;
	return Array.isArray(items) ? (items as CheckProblem[]) : [];
}

interface FinishModalProps {
	checkId: number;
	model: CheckModel;
	skladName: string;
	/** Closes the dialog and shows the goods that still lack a reason or someone to answer. */
	onShowDifferences: () => void;
	onFinished: (result: CheckModelResult) => void;
	onClose: () => void;
}

/** What finishing the model will do, before it is done for good. */
export default function FinishModal({
	checkId,
	model,
	skladName,
	onShowDifferences,
	onFinished,
	onClose,
}: FinishModalProps) {
	const query = useCheckModelResultQuery(checkId, model.brand);
	const mutation = useFinishModelMutation(checkId, model.brand);
	// The last count may still be on its way when the dialog opens; the preview is asked for again after it.
	const isSaving = useIsSavingItems(checkId, model.brand);
	const isStale = isSaving || query.isFetching;

	const result = query.data;
	const refused = refusedItems(mutation.error);
	const problems = result?.errors.length ? result.errors : refused;
	const hasOpenDifferences = problems.some(({ code }) => code === 'reason' || code === 'shares');

	let formError = '';
	if (query.isError) formError = getApiErrorMessage(query.error, 'Xatolik yuz berdi');
	else if (mutation.error && refused.length === 0) formError = getApiErrorMessage(mutation.error, "Modelni tugatib bo'lmadi");

	return (
		<Modal open onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
			<ModalContent className='max-w-[700px]'>
				<ModalHeader>
					<ModalTitle>
						{model.name} sanog'ini tugatish, {skladName}
					</ModalTitle>
				</ModalHeader>
				<ModalBody aria-busy={isStale}>
					<FormError message={formError} />
					{!result && !query.isError && 'Yuklanmoqda...'}
					{result && (
						<div className={isStale ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
							{problems.length > 0 && (
								<div role='alert' className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-ca-red'>
									<ul className='max-h-48 list-disc space-y-1 overflow-y-auto pl-4'>
										{problems.map((problem) => (
											<li key={`${problem.sklad_product}-${problem.code}`}>
												{problem.product && <b>{problem.product}: </b>}
												{problem.message}
											</li>
										))}
									</ul>
									{hasOpenDifferences && (
										<Button type='button' variant='white' className='mt-2' onClick={onShowDifferences}>
											Farqlarni ko'rsatish
										</Button>
									)}
								</div>
							)}
							<Table>
								<TableHeader>
									<TableRow>
										<Th>Sanaldi {formatProgress(model.counted_items, model.total_items)}</Th>
										<Th num>Soni</Th>
										<Th num>Summasi</Th>
									</TableRow>
								</TableHeader>
								<TableBody>
									<TotalsRows totals={model} />
									<TableRow className={TOTAL_ROW_CLASS}>
										<Td>Jami farq</Td>
										<Td num>
											<Difference value={result.diff_count} />
										</Td>
										<Td num>{formatSum(result.diff_sum)}</Td>
									</TableRow>
								</TableBody>
							</Table>
							<SharesTable shares={result.shares} />
							<p className='mt-3'>
								Bazada {formatNumber(result.changed_items)} ta tovarning soni to'g'rilanadi.
								{result.uncounted_items > 0 &&
									` Sanalmagan ${formatNumber(result.uncounted_items)} ta tovar o'zgarmaydi.`}{' '}
								Tugagach o'zgartirib bo'lmaydi.
							</p>
						</div>
					)}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' disabled={mutation.isPending} onClick={onClose}>
						Yopish
					</Button>
					<Button
						type='button'
						variant='success'
						loading={mutation.isPending}
						disabled={!result || isStale || result.errors.length > 0}
						onClick={() => mutation.mutate(undefined, { onSuccess: onFinished })}
					>
						Tugatish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
