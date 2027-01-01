import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { z } from 'zod';
import {
	Button,
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
	PriceInput,
} from '@/components/ui';
import RestoreFromArchive from '@/components/archive/RestoreFromArchive';
import {
	useCreateBrandSizeMutation,
	useUpdateBrandSizeMutation,
} from '@/services/brand-size/brand-size.queries';
import { useArchiveMutation } from '@/services/archive/archive.queries';
import { archiveErrorBody } from '@/services/archive/archive.service';
import type { ArchivedRef } from '@/services/archive/archive.types';
import { brandSizeService } from '@/services/brand-size/brand-size.service';
import type { BrandSizePayload } from '@/services/brand-size/brand-size.types';
import { useBrandSizeTypeListQuery } from '@/services/brand-size-type/brand-size-type.queries';
import { brandSizeTypeService } from '@/services/brand-size-type/brand-size-type.service';
import { useBrandListQuery } from '@/services/brand/brand.queries';
import { brandService } from '@/services/brand/brand.service';
import {
	useCreateProductCategoryMutation,
	useUpdateProductCategoryMutation,
} from '@/services/product-category/product-category.queries';
import { productCategoryService } from '@/services/product-category/product-category.service';
import type { ProductCategory, ProductCategoryPayload } from '@/services/product-category/product-category.types';
import { getApiErrorMessage } from '@/lib/errors';

const categoryFormSchema = z.object({
	name: z.string().min(1, 'Nomi kiritilishi shart'),
	sorting: z.string(),
	brand: z.string().min(1, 'Model tanlanishi shart'),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

interface SizeRowState {
	id?: number;
	size: string;
	type: string;
}

const emptySizeRow: SizeRowState = { size: '', type: '' };

interface CategoryFormModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	mode: 'create' | 'edit';
	item?: ProductCategory;
	defaultBrand?: string;
}

export default function CategoryFormModal({ open, setOpen, mode, item, defaultBrand }: CategoryFormModalProps) {
	const { notify } = useNotification();

	const { data: brandData } = useBrandListQuery({ limit: 100 });
	const brandNameById = new Map((brandData?.results ?? []).map((b) => [b.id, b.name]));

	const { data: sizeTypeData } = useBrandSizeTypeListQuery({ limit: 100 });
	const sizeTypeNameById = new Map((sizeTypeData?.results ?? []).map((t) => [t.id, t.name]));

	const {
		control,
		register,
		handleSubmit,
		setValue,
		watch,
		formState: { errors, isSubmitting },
	} = useForm<CategoryFormValues>({
		resolver: zodResolver(categoryFormSchema),
		defaultValues:
			mode === 'edit' && item
				? { name: item.name, sorting: String(item.sorting), brand: String(item.brand) }
				: { name: '', sorting: '0', brand: defaultBrand ?? '' },
	});

	const brandValue = watch('brand');

	// Brand may not be in the first page of the list, so load the selected one by id.
	const selectedBrandId = Number(brandValue) || undefined;
	const { data: selectedBrand } = useQuery({
		queryKey: ['brand', 'detail', selectedBrandId],
		queryFn: () => brandService.get(selectedBrandId!),
		enabled: !!selectedBrandId && !brandNameById.has(selectedBrandId),
	});
	if (selectedBrand) brandNameById.set(selectedBrand.id, selectedBrand.name);

	const [sizeRows, setSizeRows] = useState<SizeRowState[]>([{ ...emptySizeRow }]);
	/** Saved sizes taken out of the form; they are archived on save. */
	const [removedRows, setRemovedRows] = useState<SizeRowState[]>([]);
	const [saveError, setSaveError] = useState<unknown>(null);
	/** Set once a new category is saved, so that retrying after a failed size doesn't create it again. */
	const createdId = useRef<number | undefined>(undefined);
	const [formError, setFormError] = useState('');
	const [sortingHint, setSortingHint] = useState('');

	const createMutation = useCreateProductCategoryMutation();
	const updateMutation = useUpdateProductCategoryMutation();
	const createSizeMutation = useCreateBrandSizeMutation();
	const updateSizeMutation = useUpdateBrandSizeMutation();
	const archiveSizeMutation = useArchiveMutation('brand-size');
	const isSaving = createMutation.isPending || updateMutation.isPending;

	useEffect(() => {
		if (mode === 'create' && defaultBrand) void handleBrandChange(defaultBrand);
		if (mode !== 'edit' || !item) return;
		brandSizeService.list({ product_category: item.id }).then((existingSizes) => {
			setSizeRows(
				existingSizes.results.length
					? existingSizes.results.map((s) => ({ id: s.id, size: s.size, type: String(s.type) }))
					: [{ ...emptySizeRow }],
			);
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const loadBrandOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await brandService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((b) => ({ value: String(b.id), label: b.name })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const loadSizeTypeOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await brandSizeTypeService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.filter((t) => t.status).map((t) => ({ value: String(t.id), label: t.name })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const handleBrandChange = async (value: string) => {
		setValue('brand', value);
		if (mode !== 'create' || !value) return;
		try {
			const { first_empty_sorting, message } = await productCategoryService.getNextSorting(Number(value));
			setValue('sorting', String(first_empty_sorting));
			setSortingHint(message);
		} catch {
			// keep existing sorting if the suggestion request fails
		}
	};

	const updateSizeRow = (index: number, patch: Partial<SizeRowState>) => {
		setSizeRows((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
	};

	const addSizeRow = () => {
		setSizeRows((rows) => [...rows, { ...emptySizeRow }]);
	};

	const removeSizeRow = (index: number) => {
		setSizeRows((rows) => {
			const row = rows[index];
			if (row.id) setRemovedRows((removed) => (removed.includes(row) ? removed : [...removed, row]));
			return rows.filter((_, i) => i !== index);
		});
	};

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setSaveError(null);

		const validRows = sizeRows.filter((row) => row.type && row.size.trim());
		if (validRows.length === 0) {
			setFormError("Kamida bitta o'lcham va tur qo'shilishi shart");
			return;
		}

		const brand = Number(values.brand);
		const payload: ProductCategoryPayload = {
			name: values.name.trim(),
			sorting: Number(values.sorting) || 0,
			status: 1,
			sup_status: 1,
			brand,
		};

		try {
			const existingId = mode === 'edit' && item ? item.id : createdId.current;
			const categoryId =
				existingId !== undefined
					? (await updateMutation.mutateAsync({ id: existingId, payload })).id
					: (await createMutation.mutateAsync(payload)).id;
			createdId.current = categoryId;

			for (const row of removedRows) {
				try {
					await archiveSizeMutation.mutateAsync(row.id!);
				} catch (err) {
					if (archiveErrorBody(err)?.code !== 'already_archived') {
						// It stays: the row comes back, with the reason shown above.
						setRemovedRows((removed) => removed.filter((other) => other !== row));
						setSizeRows((rows) => [row, ...rows]);
						throw err;
					}
				}
				setRemovedRows((removed) => removed.filter((other) => other !== row));
			}

			// One by one, each row keeping its new id: a retry must not create the saved ones again.
			for (const row of validRows) {
				const sizePayload: BrandSizePayload = {
					size: row.size.trim(),
					type: Number(row.type),
					brand,
					product_category: categoryId,
				};
				if (row.id) {
					await updateSizeMutation.mutateAsync({ id: row.id, payload: sizePayload });
				} else {
					const { id } = await createSizeMutation.mutateAsync(sizePayload);
					setSizeRows((rows) => rows.map((other) => (other === row ? { ...other, id } : other)));
				}
			}

			notify({ title: mode === 'edit' ? 'Mahsulot toifasi yangilandi' : "Mahsulot toifasi qo'shildi" });
			setOpen(false);
		} catch (err) {
			setSaveError(err);
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	function handleRestored(record: ArchivedRef) {
		setSaveError(null);
		setFormError('');
		// A restored category brings its sizes back, so it is edited from the list.
		if (record.kind !== 'brandsize') return setOpen(false);
		// The row that asked for the restored size now edits it.
		const normalize = (size: string) => size.replace(/\s/g, '').toLowerCase();
		setSizeRows((rows) => {
			const index = rows.findIndex((row) => !row.id && normalize(row.size) === normalize(record.name));
			return rows.map((row, i) => (i === index ? { ...row, id: record.id } : row));
		});
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{mode === 'edit' ? 'Tahrirlash' : 'Yaratish'}</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}
						<RestoreFromArchive error={saveError} onRestored={handleRestored} />
						<FormField label='Model' error={errors.brand?.message} required horizontal={false} className='mb-3'>
							<Controller
								name='brand'
								control={control}
								render={({ field }) => (
									<Combobox
										value={field.value}
										onChange={(v) => {
											void handleBrandChange(v);
										}}
										loadOptions={loadBrandOptions}
										selectedLabel={brandNameById.get(Number(field.value))}
										placeholder='Tanlang...'
										searchPlaceholder='Model qidirish...'
									/>
								)}
							/>
						</FormField>

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Tartibi'
								error={errors.sorting?.message}
								horizontal={false}
								className='mb-0'
							>
								<Controller name='sorting' control={control} render={({ field }) => <PriceInput decimals={0} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />} />
								{sortingHint && <i className='mt-1 block text-xs text-ca-text'>{sortingHint}</i>}
							</FormField>
							<FormField label='Nomi' error={errors.name?.message} required horizontal={false} className='mb-0'>
								<Input {...register('name')} />
							</FormField>
						</div>

						{!brandValue ? (
							<p className='text-xs text-ca-theme'>Avval brandni tanlang</p>
						) : (
							<div className='border-t border-ca-border pt-3'>
								<div className='mb-2 grid grid-cols-[1fr_1fr_32px] gap-3'>
									<label className='text-xs font-semibold text-ca-heading'>
										O'lchami
										<span className='text-ca-red'> *</span>
									</label>
									<label className='text-xs font-semibold text-ca-heading'>
										Tip
										<span className='text-ca-red'> *</span>
									</label>
									<span />
								</div>
								{sizeRows.map((row, index) => (
									<div key={index} className='mb-2 grid grid-cols-[1fr_1fr_32px] items-center gap-3'>
										<Input
											value={row.size}
											onChange={(e) => updateSizeRow(index, { size: e.target.value })}
										/>
										<Combobox
											value={row.type}
											onChange={(v) => updateSizeRow(index, { type: v })}
											loadOptions={loadSizeTypeOptions}
											selectedLabel={sizeTypeNameById.get(Number(row.type))}
											placeholder='Tanlang...'
											searchPlaceholder='Tur qidirish...'
										/>
										{index === sizeRows.length - 1 ? (
											<Button
												variant='default'
												size='icon'
												type='button'
												onClick={addSizeRow}
												aria-label="Qator qo'shish"
											>
												<FaPlus />
											</Button>
										) : (
											<Button
												variant='danger'
												size='icon'
												type='button'
												onClick={() => removeSizeRow(index)}
												aria-label="Qatorni o'chirish"
											>
												<FaTrash />
											</Button>
										)}
									</div>
								))}
							</div>
						)}
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Yopish
						</Button>
						<Button type='submit' variant='primary' loading={isSaving || isSubmitting}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
