import { useRef, useState } from 'react';
import {
	Button,
	Combobox,
	type ComboboxLoadParams,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { warehouseService } from '@/services/warehouse/warehouse.service';
import type { TransferMode } from '@/services/warehouse-transfer/warehouse-transfer.types';
import QuantityInput from '@/pages/WarehouseTransferEditPage/components/QuantityInput';
import {
	type EditContext,
	type EditRow,
	type SourceProduct,
	maxQuantityFor,
	NO_TARGET_MESSAGE,
	rowErrors,
	spreadTargets,
	targetRefOf,
	variantLabel,
	withMode,
} from '@/pages/WarehouseTransferEditPage/editRows';

const MODES: { value: TransferMode; label: string; hint: string }[] = [
	{ value: 'same', label: "O'z holicha", hint: "O'lchami va tipi o'zgarmaydi" },
	{ value: 'spread', label: 'Yoyib', hint: "Boshqa o'lcham yoki tipda qabul qilinadi" },
];

interface AddItemModalProps {
	fromTypeSkladId: number;
	fromTypeSkladName: string;
	rows: EditRow[];
	ctx: EditContext;
	onAdd: (row: EditRow) => void;
	onClose: () => void;
}

export default function AddItemModal({
	fromTypeSkladId,
	fromTypeSkladName,
	rows,
	ctx,
	onAdd,
	onClose,
}: AddItemModalProps) {
	const [row, setRow] = useState<EditRow | null>(null);
	// Every product the select has loaded, so the picked option can be turned back into its product.
	const loadedProducts = useRef(new Map<string, SourceProduct>());

	async function loadProducts({ search, page }: ComboboxLoadParams) {
		const { results, nextPage } = await warehouseService.skladListPage(
			{ type_sklad: fromTypeSkladId, search: search || undefined, in_stock: true },
			page,
		);
		const products = results.flatMap((brand) =>
			brand.product_categories.flatMap((category) =>
				category.warehouses.map(
					(item): SourceProduct => ({
						warehouseId: catalogCardId(item),
						name: `${item.brand_name} ${item.product_category_name}`,
						variant: variantLabel(item.size, item.type_name ?? ''),
						brandId: item.brand_id,
						categoryId: item.product_category_id,
						// A product already in the transfer keeps the stock its row was opened with.
						count: rows.find((r) => r.source.warehouseId === catalogCardId(item))?.source.count ?? Number(item.count),
					}),
				),
			),
		);
		for (const product of products) loadedProducts.current.set(String(product.warehouseId), product);
		return {
			options: products.map((p) => ({
				value: String(p.warehouseId),
				label: `${p.name}, ${p.variant} (${formatNumber(p.count)} ta bor)`,
			})),
			hasMore: nextPage !== undefined,
		};
	}

	function handlePick(value: string) {
		const source = loadedProducts.current.get(value);
		if (!source) {
			setRow(null);
			return;
		}
		const picked: EditRow = {
			key: `new-${Date.now()}`,
			source,
			original: null,
			mode: 'same',
			sourceQuantity: '1',
			spreadTargetId: null,
			spreadQuantity: '',
			removed: false,
		};
		setRow(withMode(picked, row?.mode ?? 'same', ctx));
	}

	const allRows = row ? [...rows, row] : rows;
	const errors = row ? rowErrors(row, allRows, ctx) : {};
	const targets = row ? spreadTargets(row, ctx) : [];
	const targetVariant = row ? targetRefOf(row, ctx)?.variant : undefined;
	const isReady = row !== null && !errors.source && !errors.target;

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Tovar qo'shish</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormField label={`${fromTypeSkladName} qoldig'idagi tovar`} horizontal={false}>
						<Combobox
							value={row ? String(row.source.warehouseId) : ''}
							onChange={handlePick}
							loadOptions={loadProducts}
							placeholder='Tovarni tanlang'
							wrapOptions
						/>
					</FormField>

					<fieldset className='mb-4' disabled={!row}>
						<legend className='mb-1 text-xs font-semibold text-ca-heading'>Transfer usuli</legend>
						<div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
							{MODES.map((mode) => {
								const checked = (row?.mode ?? 'same') === mode.value;
								return (
									<label
										key={mode.value}
										className={cn(
											'flex items-start gap-2.5 rounded-[3px] border p-3',
											checked ? 'border-ca-theme bg-ca-theme/10' : 'border-ca-field-border',
											row ? 'cursor-pointer' : 'opacity-50',
										)}
									>
										<input
											type='radio'
											name='add-item-mode'
											className='mt-0.5 accent-ca-theme'
											checked={checked}
											onChange={() => row && setRow(withMode(row, mode.value, ctx))}
										/>
										<span>
											<span className='block font-semibold text-ca-heading'>{mode.label}</span>
											{mode.hint}
										</span>
									</label>
								);
							})}
						</div>
					</fieldset>

					{row?.mode === 'spread' && targets.length > 0 && (
						<FormField label='Qabul qilinadigan tovar' horizontal={false}>
							<Select
								value={row.spreadTargetId === null ? '' : String(row.spreadTargetId)}
								onValueChange={(value) => setRow({ ...row, spreadTargetId: Number(value) })}
							>
								<SelectTrigger>
									<SelectValue placeholder='Tanlang...' />
								</SelectTrigger>
								<SelectContent>
									{targets.map((target) => (
										<SelectItem key={target.warehouseId} value={String(target.warehouseId)}>
											{`${row.source.name}, ${target.variant}`}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</FormField>
					)}

					{row && errors.target === NO_TARGET_MESSAGE ? (
						<p className='text-ca-red'>
							{NO_TARGET_MESSAGE}. Tovarlar va narxlar bo'limida qo'shib qo'yishingiz mumkin.
						</p>
					) : (
						row && (
							<div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
								<div>
									<div className='mb-1 font-semibold text-ca-heading'>Yuboriladi ({row.source.variant})</div>
									<QuantityInput
										label='Yuboriladi'
										value={row.sourceQuantity}
										onChange={(sourceQuantity) => setRow({ ...row, sourceQuantity })}
										invalid={Boolean(errors.source)}
									/>
									<p className={cn('mt-1', errors.source && 'text-ca-red')}>
										{errors.source ?? `Eng ko'pi ${formatNumber(maxQuantityFor(row, allRows))}`}
									</p>
								</div>
								<div>
									<div className='mb-1 font-semibold text-ca-heading'>
										Qabul qilinadi{targetVariant && ` (${targetVariant})`}
									</div>
									{row.mode === 'spread' ? (
										<>
											<QuantityInput
												label='Qabul qilinadi'
												value={row.spreadQuantity}
												onChange={(spreadQuantity) => setRow({ ...row, spreadQuantity })}
												invalid={Boolean(errors.target) && row.spreadQuantity !== ''}
											/>
											{errors.target && (
												<p className={cn('mt-1', row.spreadQuantity !== '' && 'text-ca-red')}>
													{row.spreadQuantity === '' ? 'Sonini kiriting' : errors.target}
												</p>
											)}
										</>
									) : (
										<div className='py-2 text-sm font-semibold text-ca-heading'>
											{formatNumber(row.sourceQuantity) || '–'}
										</div>
									)}
								</div>
							</div>
						)
					)}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Bekor qilish
					</Button>
					<Button type='button' variant='theme' disabled={!isReady} onClick={() => row && onAdd(row)}>
						Qo'shish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
