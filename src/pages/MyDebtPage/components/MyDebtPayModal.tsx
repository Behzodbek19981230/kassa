import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
	Button,
	DatePicker,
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
import { type DiscountErrors, getApiErrorMessage, getDiscountErrors } from '@/lib/errors';
import { useCurrentCompany } from '@/lib/company';
import { formatNumber } from '@/lib/number';
import { usePayMyDebtMutation } from '@/services/my-debt/my-debt.queries';
import type { MyDebtPayPayload } from '@/services/my-debt/my-debt.types';

const myDebtPayFormSchema = z
	.object({
		date: z.string().min(1, 'Sana kiritilishi shart'),
		all_summ_dollar: z.string().optional(),
		discount_amount: z.string().optional(),
		discount_som: z.string().optional(),
		text: z.string().optional(),
	})
	.refine((values) => [values.all_summ_dollar, values.discount_amount, values.discount_som].some((v) => Number(v) > 0), {
		message: "To'langan summa yoki chegirma miqdoridan biri kiritilishi shart",
		path: ['all_summ_dollar'],
	});

type MyDebtPayFormValues = z.infer<typeof myDebtPayFormSchema>;

interface MyDebtPayModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	companyId: number;
	consignorId: number;
	consignorName?: string;
	currentDebt?: number;
	/** Called after a successful payment (e.g. to redirect to the payment history). */
	onPaid?: () => void;
}

export default function MyDebtPayModal({
	open,
	setOpen,
	companyId,
	consignorId,
	consignorName,
	currentDebt = 0,
	onPaid,
}: MyDebtPayModalProps) {
	const { notify } = useNotification();
	const { exchangeRate } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});

	const {
		control,
		register,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<MyDebtPayFormValues>({
		resolver: zodResolver(myDebtPayFormSchema),
		defaultValues: {
			date: new Date().toISOString().slice(0, 10),
			all_summ_dollar: '',
			discount_amount: '',
			discount_som: '',
			text: '',
		},
	});

	const payMutation = usePayMyDebtMutation();

	function handleOpenChange(next: boolean) {
		if (!next) {
			reset({ date: new Date().toISOString().slice(0, 10), all_summ_dollar: '', discount_amount: '', discount_som: '', text: '' });
			setFormError('');
			setServerErrors({});
		}
		setOpen(next);
	}

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});

		const payload: MyDebtPayPayload = {
			company: companyId,
			consignor: consignorId,
			date: values.date,
			all_summ_dollar: Number(values.all_summ_dollar) || 0,
			discount_amount: Number(values.discount_amount) || 0,
			discount_som: Number(values.discount_som) || 0,
			exchange_rate: rate > 0 ? rate : undefined,
			text: values.text?.trim() ?? '',
		};

		try {
			const result = await payMutation.mutateAsync(payload);
			notify({
				title: "To'lov qabul qilindi",
				text: `Qolgan qarz: ${formatNumber(result.summary.my_total_debt, 2)} $`,
			});
			handleOpenChange(false);
			onPaid?.();
		} catch (err) {
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={handleOpenChange}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{consignorName ? `${consignorName} qarzini to'lash` : "Qarz to'lash"}</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}
						<div className='mb-4 rounded border border-ca-theme/30 bg-ca-theme/5 px-4 py-2 text-center text-sm font-semibold text-ca-theme'>
							Joriy qarz: {formatNumber(currentDebt, 2)} $
						</div>
						<div className='mb-3 grid grid-cols-3 gap-3'>
							<FormField
								label="To'langan summa ($)"
								error={errors.all_summ_dollar?.message ?? serverErrors.all_summ_dollar ?? serverErrors.exchange_rate}
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='all_summ_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label='Chegirma ($)' error={serverErrors.discount_amount} horizontal={false} className='mb-0'>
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
						<FormField label='Sana' error={errors.date?.message} required horizontal={false} className='mb-3'>
							<Controller
								name='date'
								control={control}
								render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
							/>
						</FormField>
						<FormField label='Izoh' horizontal={false} className='mb-0'>
							<Input {...register('text')} />
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => handleOpenChange(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={payMutation.isPending}>
							To'lash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
