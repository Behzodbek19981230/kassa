import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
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
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Textarea,
	useNotification,
} from '@/components/ui';
import { useCreateConsignorMutation, useUpdateConsignorMutation } from '@/services/consignor/consignor.queries';
import { CONSIGNOR_TYPE_OPTIONS } from '@/services/consignor/consignor.types';
import type { Consignor, ConsignorPayload, ConsignorType } from '@/services/consignor/consignor.types';

import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { loadCountryOptions } from '@/pages/TwoStageImport/options';

const consignorFormSchema = z.object({
	name: z.string().min(1, 'Nomi kiritilishi shart'),
	phone: z.string().trim().min(1, 'Telefon raqami kiritilishi shart'),
	address: z.string().min(1, 'Manzil kiritilishi shart'),
	type: z.string().min(1, 'Turi tanlanishi shart'),
	country: z.string(),
});

type ConsignorFormValues = z.infer<typeof consignorFormSchema>;

interface ConsignorFormModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	mode: 'create' | 'edit';
	item?: Consignor;
}

export default function ConsignorFormModal({ open, setOpen, mode, item }: ConsignorFormModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	// Sklad Manager, Manager and Admin may only add consignors inside Uzbekistan: Turi is fixed to that and locked.
	const { hasTopLevelConsignorMenu } = usePermissions();
	const lockedType: ConsignorType | null = hasTopLevelConsignorMenu ? 'inside_uzbekistan' : null;

	const {
		register,
		control,
		handleSubmit,
		formState: { errors },
		setError,
	} = useForm<ConsignorFormValues>({
		resolver: zodResolver(consignorFormSchema),
		defaultValues:
			mode === 'edit' && item
				? { name: item.name, phone: item.phone ?? '', address: item.address, type: item.type ?? '', country: item.country ? String(item.country) : '' }
				: { name: '', phone: '', address: '', type: lockedType ?? '', country: '' },
	});

	const createMutation = useCreateConsignorMutation();
	const updateMutation = useUpdateConsignorMutation();
	// Old consignors have no country; their other fields may still be saved without one.
	const countryRequired = mode === 'create' || Boolean(item?.country);
	const isSaving = createMutation.isPending || updateMutation.isPending;

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		if (countryRequired && !values.country) {
			setError('country', { message: 'Davlatni tanlang' }, { shouldFocus: false });
			return;
		}
		const payload: ConsignorPayload = {
			name: values.name.trim(),
			phone: values.phone.trim(),
			address: values.address.trim(),
			type: lockedType ?? (values.type as ConsignorType),
			...(values.country && { country: Number(values.country) }),
		};

		try {
			if (mode === 'edit' && item) {
				await updateMutation.mutateAsync({ id: item.id, payload });
				notify({ title: "Yuk jo'natuvchi yangilandi" });
			} else {
				await createMutation.mutateAsync(payload);
				notify({ title: "Yuk jo'natuvchi qo'shildi" });
			}
			setOpen(false);
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{mode === 'edit' ? "Yuk jo'natuvchini tahrirlash" : "Yuk jo'natuvchi qo'shish"}</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}
						<FormField label='Nomi' error={errors.name?.message} required horizontal={false} className='mb-3'>
							<Input {...register('name')} />
						</FormField>
						<FormField label='Telefon' error={errors.phone?.message} required horizontal={false} className='mb-3'>
							<Controller
								name='phone'
								control={control}
								render={({ field }) => (
									<Input
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
									/>
								)}
							/>
						</FormField>
						<FormField label='Turi' error={errors.type?.message} required horizontal={false} className='mb-3'>
							<Controller
								name='type'
								control={control}
								render={({ field }) => (
									<Select value={field.value} onValueChange={field.onChange} disabled={lockedType != null}>
										<SelectTrigger>
											<SelectValue placeholder='Tanlang...' />
										</SelectTrigger>
										<SelectContent>
											{CONSIGNOR_TYPE_OPTIONS.map((option) => (
												<SelectItem key={option.value} value={option.value}>
													{option.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								)}
							/>
						</FormField>
						<FormField
							label='Davlat'
							error={errors.country?.message}
							required={countryRequired}
							horizontal={false}
							className='mb-3'
						>
							<Controller
								name='country'
								control={control}
								render={({ field }) => (
									<Combobox
										value={field.value}
										selectedLabel={item?.country_detail?.name}
										onChange={field.onChange}
										loadOptions={loadCountryOptions}
										placeholder='Davlatni tanlang'
									/>
								)}
							/>
						</FormField>
						<FormField label='Manzil' error={errors.address?.message} required horizontal={false} className='mb-3'>
							<Textarea rows={3} {...register('address')} />
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={isSaving}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
