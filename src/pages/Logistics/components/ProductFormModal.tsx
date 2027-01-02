import { useState } from 'react';
import {
	Button,
	Combobox,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { FormError } from '@/pages/Logistics/components/shared';
import { loadLinkableProductOptions, loadOutsideConsignorOptions, loadProductTypeOptions } from '@/pages/Logistics/options';
import { useSaveLogisticsProductMutation } from '@/services/logistics/logistics.queries';
import type { LogisticsProduct } from '@/services/logistics/logistics.types';

interface ProductFormModalProps {
	/** The product to edit; a new one is added when left out. */
	product?: LogisticsProduct;
	/** Preselected (and fixed) consignor when adding from the cargo form. */
	consignor?: { id: string; name: string };
	onSaved?: (product: LogisticsProduct) => void;
	onClose: () => void;
}

const SIZE_FIELDS = [
	['width', 'Eni, m'],
	['length', "Bo'yi, m"],
	['height', 'Balandligi, m'],
	['weight_kg', '1 tasi, kg'],
] as const;

/** The backend refuses a longer side: it was typed in centimetres. */
const MAX_SIDE_M = 5;

const plain = (value?: string) => (value ? String(Number(value)) : '');

export default function ProductFormModal({ product, consignor, onSaved, onClose }: ProductFormModalProps) {
	const { notify } = useNotification();
	const mutation = useSaveLogisticsProductMutation();
	const [formError, setFormError] = useState('');
	const [values, setValues] = useState({
		consignor: product ? String(product.consignor) : (consignor?.id ?? ''),
		code: product?.code ?? '',
		size: product?.size ?? '',
		type: product?.type ? String(product.type) : '',
		type_count: product?.type_count ? String(product.type_count) : '',
		width: plain(product?.width),
		length: plain(product?.length),
		height: plain(product?.height),
		weight_kg: plain(product?.weight_kg),
		warehouse: product?.warehouse ? String(product.warehouse) : '',
	});
	const set = (patch: Partial<typeof values>) => setValues((prev) => ({ ...prev, ...patch }));

	const isUsed = product?.is_used ?? false;

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		// The modal can sit inside the cargo form's page; its submit must not reach anything above.
		e.stopPropagation();
		if (!values.consignor) return setFormError("Yuk jo'natuvchini tanlang");
		if (!values.code.trim()) return setFormError('Tovar kodini kiriting');
		if (!values.type) return setFormError('Turini tanlang');
		if (!values.size.trim()) return setFormError("O'lchamini kiriting");
		if (!(Number(values.type_count) >= 1)) return setFormError('1 karobkada nechta ekanini kiriting (kamida 1)');
		if (SIZE_FIELDS.some(([key]) => !(Number(values[key]) > 0))) {
			return setFormError("Eni, bo'yi, balandligi va kg 0 dan katta bo'lishi kerak");
		}
		if ([values.width, values.length, values.height].some((side) => Number(side) > MAX_SIDE_M)) {
			return setFormError(`O'lcham metrda yoziladi (masalan 0.595), ${MAX_SIDE_M} m dan oshmasin`);
		}
		setFormError('');
		try {
			const saved = await mutation.mutateAsync({
				id: product?.id,
				payload: {
					...values,
					consignor: Number(values.consignor),
					code: values.code.trim(),
					size: values.size.trim(),
					type: Number(values.type),
					type_count: Number(values.type_count),
					warehouse: values.warehouse ? Number(values.warehouse) : null,
				},
			});
			notify({ title: 'Tovar saqlandi' });
			onSaved?.(saved);
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{product ? `Logistika tovari: ${codeLabel(product)}` : 'Yangi logistika tovari'}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
							<FormField label="Yuk jo'natuvchi" required horizontal={false} className='col-span-2 mb-0 sm:col-span-4'>
								<Combobox
									value={values.consignor}
									selectedLabel={product?.consignor_name ?? consignor?.name}
									onChange={(value) => set({ consignor: value })}
									loadOptions={loadOutsideConsignorOptions}
									disabled={isUsed || consignor !== undefined}
								/>
							</FormField>
							<FormField label='Tovar kodi' required htmlFor='product-code' horizontal={false} className='col-span-2 mb-0 sm:col-span-4'>
								<Input
									id='product-code'
									value={values.code}
									disabled={isUsed}
									onChange={(e) => set({ code: e.target.value })}
								/>
							</FormField>
							<FormField label="O'lchami" required htmlFor='product-size' horizontal={false} className='col-span-2 mb-0 sm:col-span-4'>
								<Input
									id='product-size'
									maxLength={255}
									placeholder='12.00, 28 sm'
									value={values.size}
									onChange={(e) => set({ size: e.target.value })}
								/>
							</FormField>
							<FormField label='Turi' required horizontal={false} className='col-span-2 mb-0'>
								<Combobox
									value={values.type}
									selectedLabel={product?.type_name ?? undefined}
									onChange={(value) => set({ type: value })}
									loadOptions={loadProductTypeOptions}
								/>
							</FormField>
							<FormField label='1 karobkada nechta' required htmlFor='product-type-count' horizontal={false} className='col-span-2 mb-0'>
								<PriceInput
									id='product-type-count'
									decimals={0}
									maxIntegerDigits={6}
									value={values.type_count}
									onChange={(value) => set({ type_count: value.replace('.', '') })}
								/>
							</FormField>
							{SIZE_FIELDS.map(([key, label]) => (
								<FormField key={key} label={label} required htmlFor={`product-${key}`} horizontal={false} className='mb-0'>
									<PriceInput
										id={`product-${key}`}
										decimals={key === 'weight_kg' ? 3 : 4}
										value={values[key]}
										onChange={(value) => set({ [key]: value })}
									/>
								</FormField>
							))}
							<FormField label='Bizdagi tovar' horizontal={false} className='col-span-2 mb-0 sm:col-span-4'>
								<Combobox
									value={values.warehouse}
									selectedLabel={product?.warehouse_name ?? undefined}
									onChange={(value) => set({ warehouse: value })}
									loadOptions={loadLinkableProductOptions}
									placeholder="Keyin bog'lanadi"
									disabled={product?.is_accounted}
									wrapOptions
									clearable
								/>
							</FormField>
						</div>
						{isUsed && (
							<p className='mt-3'>Yangi o'lcham keyingi yuklarga ta'sir qiladi, oldingi yuklar o'zgarmaydi.</p>
						)}
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={mutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
