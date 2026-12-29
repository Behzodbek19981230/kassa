import { isAxiosError } from 'axios';
import { useState } from 'react';
import { FaPlus, FaTrash, FaUndo } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
	Button,
	FormField,
	Panel,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	FixedTable,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	Textarea,
	useNotification,
} from '@/components/ui';
import TransferStateBadge from '@/components/TransferStateBadge';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { useProductCardNames } from '@/lib/useProductCardNames';
import { cn } from '@/lib/utils';
import { useSkladProductListQuery } from '@/services/sklad-product/sklad-product.queries';
import { useSkladTypeListQuery } from '@/services/sklad-type/sklad-type.queries';
import {
	useUpdateWarehouseTransferMutation,
	useUpdateWarehouseTransferNoteMutation,
} from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type {
	TransferMode,
	WarehouseTransferDetail,
	WarehouseTransferUserDetail,
} from '@/services/warehouse-transfer/warehouse-transfer.types';
import AddItemModal from '@/pages/WarehouseTransferEditPage/components/AddItemModal';
import QuantityInput from '@/pages/WarehouseTransferEditPage/components/QuantityInput';
import {
	availableFor,
	type EditContext,
	type EditRow,
	isRowChanged,
	rowErrors,
	savedTargetCounts,
	spreadTargets,
	type StockEffect,
	stockEffects,
	targetIdOf,
	targetRefOf,
	toEditRow,
	toItemPayload,
	withMode,
} from '@/pages/WarehouseTransferEditPage/editRows';

/** Tovar, usul, mavjud, yuboriladi, qabul qilinadi, amal */
const COLUMN_WIDTHS = [150, 128, 70, 155, 290, 46];

interface ServerError {
	side: 'source' | 'target';
	warehouseId: number;
	message: string;
}

/** Reads a 400 that names the product it is about: `{source_quantity, source_warehouse_id, available}` (or `target_…`). */
function readServerError(err: unknown): ServerError | null {
	if (!isAxiosError(err) || err.response?.status !== 400) return null;
	const data = err.response.data as Record<string, unknown> | undefined;
	if (!data || typeof data !== 'object') return null;
	const text = (key: string) => {
		const value = Array.isArray(data[key]) ? data[key][0] : data[key];
		return value == null ? '' : String(value);
	};
	for (const side of ['source', 'target'] as const) {
		const warehouseId = Number(text(`${side}_warehouse_id`));
		const message = text(`${side}_quantity`);
		if (!warehouseId || !message) continue;
		const available = text('available');
		const hint = side === 'source' ? `Eng ko'pi ${formatNumber(available)}.` : `Hozir ${formatNumber(available)} ta bor.`;
		return { side, warehouseId, message: available ? `${message} ${hint}` : message };
	}
	return null;
}

const userAt = (user?: WarehouseTransferUserDetail | null, at?: string | null) =>
	[user ? `${user.last_name} ${user.first_name}`.trim() || user.username : '', formatDateTime(at)]
		.filter(Boolean)
		.join(', ');

function InfoField({ label, children }: { label: string; children: string }) {
	return (
		<div>
			<div className='mb-1 text-xs font-semibold text-ca-heading'>{label}</div>
			<div className='py-2 text-sm text-ca-heading lg:text-xs'>{children}</div>
		</div>
	);
}

function EffectList({ title, effects }: { title: string; effects: StockEffect[] }) {
	if (effects.length === 0) return null;
	return (
		<div className='mb-4'>
			<h5 className='mb-1.5 text-xs font-semibold'>{title}</h5>
			<ul className='space-y-2'>
				{effects.map(({ warehouseId, name, variant, before, after }) => (
					<li key={warehouseId} className='flex items-start gap-3 text-xs tabular-nums'>
						<span className='min-w-0 flex-1'>
							<span className='block text-ca-heading'>{name}</span>
							{variant}
						</span>
						<span className='whitespace-nowrap'>
							{formatNumber(before)} → <b className='text-ca-heading'>{formatNumber(after)}</b>
						</span>
						<span className={cn('min-w-8 text-right font-semibold', after > before ? 'text-ca-green' : 'text-ca-red')}>
							{after > before ? '+' : '−'}
							{formatNumber(Math.abs(after - before))}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

/** Holds the edits of one transfer; `transfer` is the state it was opened with. */
export default function TransferEditForm({ transfer }: { transfer: WarehouseTransferDetail }) {
	const navigate = useNavigate();
	const { notify } = useNotification();
	const isConfirmed = Boolean(transfer.is_confirmed);
	const savedNote = transfer.note ?? '';
	const fromName = transfer.from_type_sklad_detail?.name ?? '';

	const [rows, setRows] = useState<EditRow[]>(() => transfer.items.map(toEditRow));
	const [targetCounts] = useState(() => savedTargetCounts(transfer));
	const [toTypeSkladId, setToTypeSkladId] = useState(transfer.to_type_sklad);
	const [note, setNote] = useState(savedNote);
	const [addOpen, setAddOpen] = useState(false);
	const [serverError, setServerError] = useState<ServerError | null>(null);

	const { data: skladTypesData } = useSkladTypeListQuery({ limit: 100 });
	const skladTypes = skladTypesData?.results ?? [];
	const toName = skladTypes.find((t) => t.id === toTypeSkladId)?.name ?? transfer.to_type_sklad_detail?.name ?? '';

	const names = useProductCardNames();
	const stocksQuery = useSkladProductListQuery({ type_sklad: toTypeSkladId, limit: 1000 });
	// The query keeps showing the previous sklad's rows while the next one loads; those must not be used.
	const stocks = stocksQuery.data && !stocksQuery.isPlaceholderData ? stocksQuery.data : null;

	const sameDestination = toTypeSkladId === transfer.to_type_sklad;
	const ctx: EditContext = {
		isConfirmed,
		sameDestination,
		targetStocks: stocks?.results ?? null,
		targetStocksComplete: stocks !== null && stocks.results.length >= stocks.pagination.total,
		savedTargetCounts: targetCounts,
		typeName: (stock) => names.typeName(stock.warehouse_detail),
	};

	const updateMutation = useUpdateWarehouseTransferMutation();
	const noteMutation = useUpdateWarehouseTransferNoteMutation();
	const isSaving = updateMutation.isPending || noteMutation.isPending;

	const errorsByKey = new Map(rows.map((row) => [row.key, rowErrors(row, rows, ctx)]));
	const errorCount = [...errorsByKey.values()].filter((e) => e.source || e.target).length;
	const activeRows = rows.filter((row) => !row.removed);
	const stockChanged = !sameDestination || rows.some(isRowChanged);
	const noteChanged = note.trim() !== savedNote.trim();
	const canSave =
		errorCount === 0 && activeRows.length > 0 && (stockChanged || noteChanged) && !stocksQuery.isLoading &&
		!stocksQuery.isPlaceholderData;
	const effects = errorCount === 0 ? stockEffects(rows, ctx) : null;

	function changeRow(key: string, change: (row: EditRow) => EditRow) {
		setServerError(null);
		setRows((prev) => prev.map((row) => (row.key === key ? change(row) : row)));
	}

	function toggleRemoved(row: EditRow) {
		if (row.original) {
			changeRow(row.key, (r) => ({ ...r, removed: !r.removed }));
			return;
		}
		setServerError(null);
		setRows((prev) => prev.filter((r) => r.key !== row.key));
	}

	function handleDestinationChange(value: string) {
		const id = Number(value);
		setServerError(null);
		setToTypeSkladId(id);
		// A spread target belongs to the sklad it was picked in, so it is picked again; going back restores the saved one.
		const isSaved = id === transfer.to_type_sklad;
		setRows((prev) =>
			prev.map((row) =>
				row.mode === 'spread'
					? {
							...row,
							spreadTargetId: isSaved && row.original?.mode === 'spread' ? row.original.target.warehouseId : null,
						}
					: row,
			),
		);
	}

	async function handleSave() {
		setServerError(null);
		try {
			if (stockChanged) {
				await updateMutation.mutateAsync({
					id: transfer.id,
					payload: {
						from_type_sklad_id: transfer.from_type_sklad,
						to_type_sklad_id: toTypeSkladId,
						items: activeRows.map(toItemPayload),
						note: note.trim(),
					},
				});
			} else {
				await noteMutation.mutateAsync({ id: transfer.id, note: note.trim() });
			}
			notify({ title: "Transfer o'zgartirildi" });
			navigate(`/warehouse-transfer/${transfer.id}`, { replace: true });
		} catch (err) {
			setServerError(readServerError(err));
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi') });
		}
	}

	function serverErrorFor(row: EditRow, side: ServerError['side']) {
		if (serverError?.side !== side) return undefined;
		const ids =
			side === 'source' ? [row.source.warehouseId] : [targetIdOf(row), row.original?.target.warehouseId];
		return ids.includes(serverError.warehouseId) ? serverError.message : undefined;
	}

	return (
		<>
			<Panel
				title={`Transferni o'zgartirish №${transfer.id}`}
				actions={<TransferStateBadge transfer={transfer} />}
			>
				<div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
					<InfoField label='Qayerdan'>{fromName}</InfoField>
					{isConfirmed ? (
						<InfoField label='Qayerga'>{toName}</InfoField>
					) : (
						<FormField label='Qayerga' horizontal={false} className='mb-0'>
							<Select value={String(toTypeSkladId)} onValueChange={handleDestinationChange} disabled={isSaving}>
								<SelectTrigger>
									<SelectValue placeholder={toName} />
								</SelectTrigger>
								<SelectContent>
									{skladTypes
										.filter((t) => t.id !== transfer.from_type_sklad)
										.map((t) => (
											<SelectItem key={t.id} value={String(t.id)}>
												{t.name}
											</SelectItem>
										))}
								</SelectContent>
							</Select>
						</FormField>
					)}
					<InfoField label='Kim yaratgan'>{userAt(transfer.created_by_detail, transfer.created_time)}</InfoField>
					<InfoField label='Kim tasdiqlagan'>
						{isConfirmed
							? userAt(transfer.confirmed_by_detail, transfer.confirmed_at)
							: 'Hali tasdiqlanmagan'}
					</InfoField>
				</div>
			</Panel>

			{isConfirmed && (
				<div className='mb-5 rounded-[3px] border border-ca-orange/40 bg-ca-orange/10 px-4 py-2.5 text-xs text-ca-heading'>
					Bu transfer tasdiqlangan. Saqlasangiz, ikkala skladning qoldig'i ham darhol o'zgaradi.
				</div>
			)}
			{errorCount > 0 && (
				<div
					role='alert'
					className='mb-5 rounded-[3px] border border-ca-danger-border bg-ca-danger-bg px-4 py-2.5 text-xs text-ca-red'
				>
					{errorCount} ta tovarda xato bor. To'g'rilang, keyin saqlash ochiladi.
				</div>
			)}

			<div className='grid grid-cols-1 items-start gap-5 min-[1440px]:grid-cols-[minmax(0,1fr)_320px]'>
				<Panel title='Tovarlar' className='mb-0'>
					<div className='overflow-x-auto'>
						<FixedTable widths={COLUMN_WIDTHS} className='[&_td]:px-2 [&_th]:px-2'>
							<TableHeader>
								<TableRow>
									<TableHead>Tovar</TableHead>
									<TableHead>Usul</TableHead>
									<TableHead className='text-right'>Mavjud</TableHead>
									<TableHead>Yuboriladi</TableHead>
									<TableHead>Qabul qilinadi</TableHead>
									<TableHead />
								</TableRow>
							</TableHeader>
							<TableBody>
								{rows.map((row) => {
									const errors = errorsByKey.get(row.key) ?? {};
									const sourceError = errors.source ?? serverErrorFor(row, 'source');
									const targetError = errors.target ?? serverErrorFor(row, 'target');
									const isNew = row.original === null;
									const isChanged = isRowChanged(row);
									const cell = row.removed
										? 'bg-ca-red/5'
										: isNew
											? 'bg-ca-aqua/10'
											: isChanged
												? 'bg-ca-orange/10'
												: undefined;
									const locked = row.removed || isSaving;
									const targets = row.mode === 'spread' ? spreadTargets(row, ctx) : [];
									return (
										<TableRow key={row.key}>
											<TableCell className={cell}>
												<span
													className={cn(
														'font-semibold',
														row.removed ? 'line-through' : 'text-ca-heading',
													)}
												>
													{row.source.name}
												</span>
												{row.removed ? (
													<span className='ml-2 text-xs font-semibold text-ca-red'>Olib tashlanadi</span>
												) : isNew ? (
													<span className='ml-2 text-xs font-semibold text-ca-aqua'>Yangi</span>
												) : (
													isChanged && (
														<span className='ml-2 text-xs font-semibold text-ca-orange'>O'zgardi</span>
													)
												)}
												<div className='text-xs'>{row.source.variant}</div>
											</TableCell>
											<TableCell className={cell}>
												<div className='w-28'>
													<Select
														value={row.mode}
														disabled={locked}
														onValueChange={(mode) =>
															changeRow(row.key, (r) => withMode(r, mode as TransferMode, ctx))
														}
													>
														<SelectTrigger>
															<SelectValue />
														</SelectTrigger>
														<SelectContent>
															<SelectItem value='same'>O'z holicha</SelectItem>
															<SelectItem value='spread'>Yoyib</SelectItem>
														</SelectContent>
													</Select>
												</div>
											</TableCell>
											<TableCell className={cn('text-right tabular-nums', cell)}>
												{formatNumber(availableFor(row, rows))}
											</TableCell>
											<TableCell className={cell}>
												<QuantityInput
													label={`Yuboriladi: ${row.source.name}, ${row.source.variant}`}
													value={row.sourceQuantity}
													onChange={(sourceQuantity) =>
														changeRow(row.key, (r) => ({ ...r, sourceQuantity }))
													}
													disabled={locked}
													invalid={Boolean(sourceError)}
												/>
												{sourceError ? (
													<p className='mt-1 max-w-52 text-xs text-ca-red'>{sourceError}</p>
												) : (
													row.original &&
													!row.removed &&
													Number(row.sourceQuantity) !== row.original.sourceQuantity && (
														<p className='mt-1 text-xs'>
															Oldin {formatNumber(row.original.sourceQuantity)} edi
														</p>
													)
												)}
											</TableCell>
											<TableCell className={cell}>
												{row.mode === 'spread' ? (
													<div className='flex items-center gap-2'>
														<QuantityInput
															label={`Qabul qilinadi: ${row.source.name}, ${row.source.variant}`}
															value={row.spreadQuantity}
															onChange={(spreadQuantity) =>
																changeRow(row.key, (r) => ({ ...r, spreadQuantity }))
															}
															disabled={locked}
															invalid={Boolean(targetError)}
														/>
														<div className='w-32'>
															<Select
																value={row.spreadTargetId === null ? '' : String(row.spreadTargetId)}
																disabled={locked}
																onValueChange={(value) =>
																	changeRow(row.key, (r) => ({ ...r, spreadTargetId: Number(value) }))
																}
															>
																<SelectTrigger>
																	<SelectValue placeholder='Tanlang...' />
																</SelectTrigger>
																<SelectContent>
																	{targets.map((target) => (
																		<SelectItem key={target.warehouseId} value={String(target.warehouseId)}>
																			{target.variant}
																		</SelectItem>
																	))}
																</SelectContent>
															</Select>
														</div>
													</div>
												) : (
													<>
														<span className='font-semibold text-ca-heading'>
															{row.removed ? '–' : formatNumber(row.sourceQuantity) || '–'}
														</span>
														<div className='text-xs'>{targetRefOf(row, ctx)?.variant}</div>
													</>
												)}
												{targetError && <p className='mt-1 max-w-72 text-xs text-ca-red'>{targetError}</p>}
											</TableCell>
											<TableCell className={cn('text-right', cell)}>
												<Button
													type='button'
													variant={row.removed ? 'default' : 'danger'}
													size='icon'
													title={row.removed ? 'Qaytarish' : 'Olib tashlash'}
													aria-label={row.removed ? 'Qaytarish' : 'Olib tashlash'}
													disabled={isSaving}
													onClick={() => toggleRemoved(row)}
												>
													{row.removed ? <FaUndo /> : <FaTrash />}
												</Button>
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</FixedTable>
					</div>
					{stocksQuery.isError && (
						<p className='mt-3 text-xs text-ca-red'>
							{toName} tovarlarini yuklab bo'lmadi: {getApiErrorMessage(stocksQuery.error, 'Xatolik yuz berdi')}
						</p>
					)}
					<Button
						type='button'
						variant='theme'
						className='mt-4'
						disabled={isSaving || stocksQuery.isLoading || stocksQuery.isPlaceholderData}
						onClick={() => setAddOpen(true)}
					>
						<FaPlus className='mr-1.5' /> Tovar qo'shish
					</Button>
				</Panel>

				<Panel title='Saqlangandan keyin qoldiq' className='mb-0'>
					{!effects ? (
						<p className='mb-4 text-xs'>Xato to'g'rilangach hisoblanadi.</p>
					) : effects.source.length + effects.target.length === 0 ? (
						<p className='mb-4 text-xs'>Hozircha qoldiq o'zgarmaydi.</p>
					) : (
						<>
							<EffectList title={fromName} effects={effects.source} />
							<EffectList title={toName} effects={effects.target} />
						</>
					)}

					<FormField label='Izoh' htmlFor='transfer-note' horizontal={false}>
						<Textarea
							id='transfer-note'
							rows={3}
							value={note}
							disabled={isSaving}
							onChange={(e) => setNote(e.target.value)}
						/>
					</FormField>

					{activeRows.length === 0 && (
						<p className='mb-3 text-xs text-ca-red'>
							Kamida bitta tovar qolishi kerak. Hammasini olib tashlash uchun transferni o'chiring.
						</p>
					)}
					<div className='flex gap-2'>
						<Button
							type='button'
							variant='theme'
							className='flex-1'
							disabled={!canSave}
							loading={isSaving}
							onClick={handleSave}
						>
							Saqlash
						</Button>
						<Button type='button' variant='white' disabled={isSaving} onClick={() => navigate(-1)}>
							Bekor qilish
						</Button>
					</div>
					<p className='mt-3 text-xs'>
						Saqlangach, Super Admin, Admin va Sklad managerlarga Telegram xabar boradi.
						{Boolean(transfer.employees?.length) &&
							" Tovarlar yoki qabul qiluvchi sklad o'zgarsa, biriktirilgan hodimlarga yangi rasm yuboriladi."}
					</p>
				</Panel>
			</div>

			{addOpen && (
				<AddItemModal
					fromTypeSkladId={transfer.from_type_sklad}
					fromTypeSkladName={fromName}
					rows={rows}
					ctx={ctx}
					onAdd={(row) => {
						setServerError(null);
						setRows((prev) => [...prev, row]);
						setAddOpen(false);
					}}
					onClose={() => setAddOpen(false)}
				/>
			)}
		</>
	);
}
