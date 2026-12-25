import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
	Button,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	RadioGroup,
	useNotification,
} from '@/components/ui';
import { useCreateSkladTypeMutation, useUpdateSkladTypeMutation } from '@/services/sklad-type/sklad-type.queries';
import type { SkladType, SkladTypePayload } from '@/services/sklad-type/sklad-type.types';
import { getApiErrorMessage } from '@/lib/errors';

const skladTypeFormSchema = z.object({
	name: z.string().min(1, 'Nomi kiritilishi shart'),
	// Picked by hand: a wrong default would send transfers to the wrong people.
	kind: z.enum(['sklad', 'shop'], { error: 'Turini tanlang' }),
});

type SkladTypeFormValues = z.infer<typeof skladTypeFormSchema>;

interface SkladTypeFormModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	mode: 'create' | 'edit';
	item?: SkladType;
}

export default function SkladTypeFormModal({ open, setOpen, mode, item }: SkladTypeFormModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');

	const {
		register,
		control,
		handleSubmit,
		formState: { errors },
	} = useForm<SkladTypeFormValues>({
		resolver: zodResolver(skladTypeFormSchema),
		defaultValues: {
			name: item?.name ?? '',
			kind: item?.is_sklad === undefined ? undefined : item.is_sklad ? 'sklad' : 'shop',
		},
	});

	const createMutation = useCreateSkladTypeMutation();
	const updateMutation = useUpdateSkladTypeMutation();
	const isSaving = createMutation.isPending || updateMutation.isPending;

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		const payload: SkladTypePayload = { name: values.name.trim(), is_sklad: values.kind === 'sklad' };

		try {
			if (mode === 'edit' && item) {
				await updateMutation.mutateAsync({ id: item.id, payload });
				notify({ title: 'Sklad yangilandi' });
			} else {
				await createMutation.mutateAsync(payload);
				notify({ title: "Sklad qo'shildi" });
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
					<ModalTitle>{mode === 'edit' ? 'Skladni tahrirlash' : "Sklad qo'shish"}</ModalTitle>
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
						<FormField label='Turi' error={errors.kind?.message} required horizontal={false} className='mb-0'>
							<Controller
								control={control}
								name='kind'
								render={({ field }) => (
									<RadioGroup
										name='sklad-type-kind'
										value={field.value ?? ''}
										onChange={field.onChange}
										options={[
											{ value: 'sklad', label: 'Sklad' },
											{ value: 'shop', label: "Do'kon" },
										]}
										inline
									/>
								)}
							/>
							<p className='mt-1.5 text-[11px]'>
								Shu yerdan chiqadigan transferlar kimga biriktirilishi va kim tasdiqlashi shunga bog'liq.
							</p>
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
