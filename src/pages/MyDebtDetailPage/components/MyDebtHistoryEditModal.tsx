import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
	Button,
	DatePicker,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { type DiscountErrors, getApiErrorMessage, getDiscountErrors } from '@/lib/errors';
import { useUpdateMyDebtHistoryMutation } from '@/services/my-debt/my-debt-history.queries';
import type { MyDebtHistoryItem } from '@/services/my-debt/my-debt-history.types';

const myDebtHistoryEditSchema = z.object({
	cr_date: z.string().min(1, 'Sana kiritilishi shart'),
	total_debt: z.string().min(1, 'Qarz miqdori kiritilishi shart'),
	discount_amount: z.string().optional(),
	discount_som: z.string().optional(),
	all_summ_dollar: z.string().min(1, 'Jami summa kiritilishi shart'),
});

type MyDebtHistoryEditFormValues = z.infer<typeof myDebtHistoryEditSchema>;

interface MyDebtHistoryEditModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	/** The list row (detail page) or the grouped history row. */
	item: Pick<MyDebtHistoryItem, 'id' | 'cr_date' | 'total_debt' | 'discount_amount' | 'all_summ_dollar'> & {
		discount_som?: string | null;
		exchange_rate?: string;
	};
}

export default function MyDebtHistoryEditModal({ open, setOpen, item }: MyDebtHistoryEditModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});
	const updateMutation = useUpdateMyDebtHistoryMutation();
	const { exchangeRate } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);

	const {
		control,
		handleSubmit,
		formState: { errors },
	} = useForm<MyDebtHistoryEditFormValues>({
		resolver: zodResolver(myDebtHistoryEditSchema),
		defaultValues: {
			cr_date: item.cr_date,
			total_debt: String(item.total_debt),
			discount_amount: String(item.discount_amount),
			discount_som: String(Number(item.discount_som) || 0),
			all_summ_dollar: String(item.all_summ_dollar),
		},
	});

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});
		const discountSom = Number(values.discount_som) || 0;
		// A so'm discount is converted by the record's own rate when it has one; otherwise the header's rate is sent.
		const ownRate = Number(item.exchange_rate);
		const sentRate = discountSom > 0 && ownRate >= 1000 ? ownRate : rate;
		try {
			await updateMutation.mutateAsync({
				id: item.id,
				payload: {
					cr_date: values.cr_date,
					total_debt: Number(values.total_debt) || 0,
					discount_amount: Number(values.discount_amount) || 0,
					discount_som: discountSom,
					// The rate never comes from the form.
					...(sentRate > 0 ? { exchange_rate: sentRate } : {}),
					all_summ_dollar: Number(values.all_summ_dollar) || 0,
				},
			});
			notify({ title: 'Yozuv yangilandi' });
			setOpen(false);
		} catch (err) {
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Qarz tarixini tahrirlash</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label='Sana' error={errors.cr_date?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='cr_date'
									control={control}
									render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField
								label='Qarz miqdori ($)'
								error={errors.total_debt?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='total_debt'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Chegirma ($)'
								error={errors.discount_amount?.message ?? serverErrors.discount_amount}
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='discount_amount'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label="Chegirma (so'm)" error={serverErrors.discount_som} horizontal={false} className='mb-0'>
								<Controller
									name='discount_som'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>
						<FormField
							label='Jami summa ($)'
							error={errors.all_summ_dollar?.message ?? serverErrors.all_summ_dollar ?? serverErrors.exchange_rate}
							required
							horizontal={false}
							className='mb-0'
						>
							<Controller
								name='all_summ_dollar'
								control={control}
								render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
							/>
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={updateMutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
