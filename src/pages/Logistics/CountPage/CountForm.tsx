import { type ReactNode, useState } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import { Navigate } from 'react-router-dom';
import {
	Button,
	Combobox,
	Panel,
	PriceInput,
	FixedTable,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { Difference } from '@/pages/Logistics/components/Difference';
import LinkProductModal from '@/pages/Logistics/components/LinkProductModal';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import { Filter, FormError, InfoGrid, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import CostPreview from '@/pages/Logistics/CountPage/CostPreview';
import { formatCount } from '@/pages/Logistics/money';
import { PAYER_OPTIONS } from '@/pages/Logistics/options';
import { useDebouncedPayload } from '@/pages/Logistics/useCalculation';
import { useLeaveTo } from '@/pages/Logistics/useGoBack';
import { type LogisticsDocumentKind, useCountMutation } from '@/services/logistics/logistics.queries';
import type { ShortagePayer } from '@/services/logistics/logistics.types';

/** Tovar kodi, nomi, bizdagi tovar, jo'natilgan, sanaldi, farq */
const COLUMN_WIDTHS = [110, 200, 220, 100, 140, 90];

interface CountItem {
	id: number;
	product: number;
	code: string;
	name: string;
	warehouse: number | null;
	warehouse_name: string | null;
	quantity: number;
	/** The most that can be entered; null: no limit. */
	max: number | null;
}

export interface CountDocument {
	kind: LogisticsDocumentKind;
	id: number;
	title: string;
	/** Where "Orqaga" leads when the page was opened by a direct link. */
	listPath: string;
	/** Shown once the count is accepted. */
	detailPath: string;
	isCounted: boolean;
	redirectTo?: string;
	recountRequired: boolean;
	/** Whether who pays for a shortage is decided here. */
	hasPayer: boolean;
	date: string;
	info: [label: string, value: ReactNode][];
	items: CountItem[];
}

const RECOUNT_MESSAGE = 'Avvalgi sanashda farq chiqqan, qayta sanang.';

export default function CountForm({ document }: { document: CountDocument }) {
	const { kind, id, items, listPath, detailPath } = document;
	const leaveTo = useLeaveTo();
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canManageLogistics, canEditLogisticsProducts } = usePermissions();
	const mutation = useCountMutation(kind);
	const [counts, setCounts] = useState<Record<number, string>>({});
	const [payer, setPayer] = useState<ShortagePayer>('consignor');
	/** Set after a count with a difference: the warning text. The next confirmation is then final. */
	const [recountMessage, setRecountMessage] = useState(document.recountRequired ? RECOUNT_MESSAGE : '');
	const [linking, setLinking] = useState<CountItem | null>(null);
	const [formError, setFormError] = useState('');

	const isFilled = (item: CountItem) => (counts[item.id] ?? '') !== '';
	const difference = (item: CountItem) => (isFilled(item) ? Number(counts[item.id]) - Number(item.quantity) : null);
	const overLimit = (item: CountItem) => item.max !== null && Number(counts[item.id] || 0) > Number(item.max);
	const allFilled = items.length > 0 && items.every(isFilled);
	const excess = items.find(overLimit);
	const unlinked = items.find((item) => !item.warehouse);
	const isReady = allFilled && !excess;
	const payload = items.map((item) => ({ id: item.id, counted: Number(counts[item.id] || 0) }));

	const showPreview = kind === 'trip' && canManageLogistics;
	const preview = useDebouncedPayload(showPreview && isReady && !unlinked ? payload : null);

	const showPayer = document.hasPayer && canManageLogistics && items.some((item) => (difference(item) ?? 0) < 0);
	const totalDifference = allFilled ? items.reduce((sum, item) => sum + (difference(item) ?? 0), 0) : null;

	if (document.redirectTo) return <Navigate to={document.redirectTo} replace />;
	// Also where an accepted count lands once the document is refetched.
	if (document.isCounted) return <Navigate to={detailPath} replace />;

	async function handleConfirm() {
		if (!allFilled) return setFormError('Hamma kod sanalishi kerak');
		if (excess) return setFormError(`${excess.code}: eng ko'pi ${formatCount(excess.max)} ta, ortig'i hujjatda yo'q`);
		if (unlinked) return setFormError(`${unlinked.code}: avval bizdagi tovarga bog'lang`);
		setFormError('');
		try {
			const result = await mutation.mutateAsync({
				id,
				payload: {
					items: payload,
					...(recountMessage && { recount: true }),
					...(showPayer && { shortage_payer: payer }),
				},
			});
			if (result.status === 'recount') {
				const recount = new Set(result.items);
				setRecountMessage(result.message || RECOUNT_MESSAGE);
				setCounts((prev) =>
					Object.fromEntries(Object.entries(prev).filter(([itemId]) => !recount.has(Number(itemId)))),
				);
				window.scrollTo({ top: 0, behavior: 'smooth' });
				return;
			}
			const waiting = result.document.state === 'waiting';
			notify({
				title: kind === 'cargo' ? 'Logistika skladiga qabul qilindi' : 'Skladga kirim qilindi',
				text: waiting ? 'Farqning sababi aniqlanguncha kutadi' : undefined,
			});
			leaveTo(detailPath);
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Tasdiqlashda xatolik yuz berdi'));
		}
	}

	return (
		<>
			<Panel
				title={<BackTitle fallback={listPath}>{document.title}</BackTitle>}
			>
				<InfoGrid items={[...document.info, ["Jo'natilgan sana", formatDate(document.date)]]} />
			</Panel>

			{recountMessage && (
				<div
					role='alert'
					className='mb-5 flex items-center gap-2 rounded border border-ca-orange bg-ca-orange/15 px-4 py-3 text-sm font-semibold text-ca-heading'
				>
					<FaExclamationTriangle className='shrink-0 text-ca-orange' />
					{recountMessage}
				</div>
			)}

			<Panel title='Tovarlar'>
				<div className='overflow-x-auto'>
					<FixedTable widths={COLUMN_WIDTHS}>
						<TableHeader>
							<TableRow>
								<Th>Tovar kodi</Th>
								<Th>Nomi</Th>
								<Th>Bizdagi tovar</Th>
								<Th num>Jo'natilgan</Th>
								<Th num>Sanaldi</Th>
								<Th num>Farq</Th>
							</TableRow>
						</TableHeader>
						<TableBody>
							{items.map((item) => (
								<TableRow key={item.id}>
									<Td strong>{item.code}</Td>
									<Td>{item.name}</Td>
									<Td>
										{item.warehouse ? (
											item.warehouse_name
										) : canEditLogisticsProducts && canWrite ? (
											<Button type='button' variant='warning' onClick={() => setLinking(item)}>
												Tovarga bog'lash
											</Button>
										) : (
											<span className='text-ca-red'>Bog'lanmagan</span>
										)}
									</Td>
									<Td num>{formatCount(item.quantity)}</Td>
									<Td num>
										<PriceInput
											aria-label={`${item.code}: sanaldi`}
											aria-invalid={overLimit(item)}
											className={overLimit(item) ? 'border-ca-red text-right' : 'text-right'}
											decimals={0}
											value={counts[item.id] ?? ''}
											onChange={(value) => setCounts((prev) => ({ ...prev, [item.id]: value.replace('.', '') }))}
										/>
										{overLimit(item) && (
											<small className='text-ca-red'>eng ko'pi {formatCount(item.max)}</small>
										)}
									</Td>
									<Td num strong>
										<Difference value={difference(item)} />
									</Td>
								</TableRow>
							))}
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={3}>Jami</Td>
								<Td num>{formatCount(items.reduce((sum, item) => sum + Number(item.quantity), 0))}</Td>
								<Td num>{formatCount(payload.reduce((sum, item) => sum + item.counted, 0))}</Td>
								<Td num>
									<Difference value={totalDifference} />
								</Td>
							</TableRow>
						</TableBody>
					</FixedTable>
				</div>

				{showPayer && (
					<div className='mt-4 max-w-xs'>
						<Filter label="Kamomadni kim to'laydi">
							<Combobox
								value={payer}
								onChange={(value) => value && setPayer(value as ShortagePayer)}
								options={PAYER_OPTIONS}
							/>
						</Filter>
					</div>
				)}
			</Panel>

			{showPreview && <CostPreview tripId={id} items={preview.payload} stale={preview.isWaiting} />}

			<FormError message={formError} />
			<div className='flex justify-end'>
				<Button
					type='button'
					variant='success'
					size='lg'
					loading={mutation.isPending}
					disabled={!canWrite}
					onClick={handleConfirm}
				>
					{kind === 'cargo' ? 'Tasdiqlash' : 'Tasdiqlash va skladga kirim qilish'}
				</Button>
			</div>

			{linking && (
				<LinkProductModal
					product={{ id: linking.product, code: linking.code, name: linking.name }}
					onClose={() => setLinking(null)}
				/>
			)}
		</>
	);
}
