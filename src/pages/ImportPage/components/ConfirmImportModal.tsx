import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaCashRegister } from 'react-icons/fa';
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
	Textarea,
	useNotification,
} from '@/components/ui';
import { type DiscountErrors, getApiErrorMessage, getDiscountErrors } from '@/lib/errors';
import { somToDollar } from '@/lib/discount';
import { formatNumber } from '@/lib/number';
import { useCurrentCompany } from '@/lib/company';
import { useConfirmImportMutation } from '@/services/import-cart-draft/import-cart-draft.queries';

const confirmImportFormSchema = z.object({
	date: z.string().min(1, 'Sana kiritilishi shart'),
	discount_amount: z.string().optional(),
	discount_som: z.string().optional(),
	sum_dollar: z.string().min(1, 'Summani kiriting (0 ham mumkin)'),
	sum_som: z.string().min(1, 'Summani kiriting (0 ham mumkin)'),
	car_number: z.string().min(1, 'Mashina raqamini kiriting'),
	comment: z.string().optional(),
});

type ConfirmImportFormValues = z.infer<typeof confirmImportFormSchema>;

interface ConfirmImportModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	companyId: number;
	consignorId: number;
	cartCount: number;
	allImportDollar: number;
	onConfirmed: () => void;
}

export default function ConfirmImportModal({
	open,
	setOpen,
	companyId,
	consignorId,
	cartCount,
	allImportDollar,
	onConfirmed,
}: ConfirmImportModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});

	const { exchangeRate } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);

	const {
		control,
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<ConfirmImportFormValues>({
		resolver: zodResolver(confirmImportFormSchema),
		defaultValues: {
			date: new Date().toISOString().slice(0, 10),
			discount_amount: '0',
			discount_som: '0',
			sum_dollar: '',
			sum_som: '',
			car_number: '',
			comment: '',
		},
	});

	const discountAmount = watch('discount_amount');
	const discountSom = watch('discount_som');
	const sumDollar = watch('sum_dollar');
	const sumSom = watch('sum_som');

	const givenSumDollar = (Number(sumDollar) || 0) + somToDollar(sumSom, rate);
	// Both discounts come off the debt apart from the payment.
	const remaining = allImportDollar - givenSumDollar - (Number(discountAmount) || 0) - somToDollar(discountSom, rate);

	const confirmImportMutation = useConfirmImportMutation();

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});
		if (!rate) {
			setFormError("Dollar kursi yuklanmoqda, birozdan so'ng qayta urinib ko'ring.");
			return;
		}

		try {
			await confirmImportMutation.mutateAsync({
				company: companyId,
				consignor: consignorId,
				date: values.date,
				exchange_rate: rate,
				given_sum_dollar: givenSumDollar.toFixed(2),
				sum_dollar: values.sum_dollar || '0',
				sum_som: values.sum_som || '0',
				discount_amount: values.discount_amount || '0',
				discount_som: values.discount_som || '0',
				car_number: values.car_number?.trim(),
				comment: values.comment?.trim(),
			});
			notify({ title: 'Import tasdiqlandi' });
			setOpen(false);
			onConfirmed();
		} catch (err) {
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, 'Tasdiqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-2xl'>
				<ModalHeader>
					<ModalTitle>Importni tasdiqlash</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}

						<div className='mb-4 grid grid-cols-3 gap-2 rounded-[3px] bg-ca-silver p-3 text-center text-xs'>
							<div>
								<div className='text-ca-text'>Soni</div>
								<div className='font-bold text-ca-red'>{formatNumber(cartCount)}</div>
							</div>
							<div>
								<div className='text-ca-text'>Jami import ($)</div>
								<div className='font-bold text-ca-red'>
									{formatNumber(allImportDollar, 2)}$
									{rate > 0 && (
										<span className='ml-1 font-normal text-ca-text'>
											({formatNumber(allImportDollar * rate, 0)})
										</span>
									)}
								</div>
							</div>
							<div>
								<div className='text-ca-text'>Qoldiq</div>
								<div className={remaining > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
									{formatNumber(remaining, 2)}$
									{rate > 0 && (
										<span className='ml-1 font-normal text-ca-text'>
											({formatNumber(remaining * rate, 0)})
										</span>
									)}
								</div>
							</div>
						</div>

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label='Sana' error={errors.date?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='date'
									control={control}
									render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label='Dollar kursi' error={serverErrors.exchange_rate} horizontal={false} className='mb-0'>
								<PriceInput value={rate ? String(rate) : ''} disabled />
							</FormField>
						</div>

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Sum dollar ($)'
								error={errors.sum_dollar?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='sum_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField
								label="Sum so'mda"
								error={errors.sum_som?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='sum_som'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>

						<div className='mb-3 grid grid-cols-3 gap-3'>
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
							<FormField label='Berilgan summa ($)' horizontal={false} className='mb-0'>
								<PriceInput value={givenSumDollar.toFixed(2)} disabled />
							</FormField>
						</div>

						<FormField
							label='Mashina raqami'
							error={errors.car_number?.message}
							required
							horizontal={false}
							className='mb-3'
						>
							<Input {...register('car_number')} placeholder='01A123AA' />
						</FormField>

						<FormField label='Izoh' horizontal={false} className='mb-0'>
							<Textarea rows={2} {...register('comment')} />
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='danger' loading={confirmImportMutation.isPending}>
							<FaCashRegister className='mr-1.5' /> Importni tasdiqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
