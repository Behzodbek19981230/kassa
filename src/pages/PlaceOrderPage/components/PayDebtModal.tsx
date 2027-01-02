import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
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
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { type DiscountErrors, getApiErrorMessage, getDiscountErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { paymentTotalDollar } from '@/lib/discount';
import { useClientQuery } from '@/services/client/client.queries';
import { useCurrentCompany } from '@/lib/company';
import { usePayDebtMutation } from '@/services/order-account-history/order-account-history.queries';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';

const payDebtFormSchema = z
	.object({
	date: z.string().min(1, 'Sana kiritilishi shart'),
	text: z.string().optional(),
	discount_amount: z.string().optional(),
	discount_som: z.string().optional(),
	sum_som: z.string().trim().min(1, "Summa so'm kiritilishi shart"),
	summ_dollar: z.string().trim().min(1, 'Summa ($) kiritilishi shart'),
	summ_cart: z.string().trim().min(1, 'Summa karta kiritilishi shart'),
	sum_transfers: z.string().trim().min(1, 'Summa transfer kiritilishi shart'),
	zdacha_sum: z.string().optional(),
	zdacha_dollar: z.string().optional(),
	payment_card: z.string(),
	})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.summ_cart) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type PayDebtFormValues = z.infer<typeof payDebtFormSchema>;

interface PayDebtModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	companyId: number;
	clientId: number;
	onPaid?: () => void;
}

export default function PayDebtModal({ open, setOpen, companyId, clientId, onPaid }: PayDebtModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});

	const { data: client } = useClientQuery(clientId);
	const { exchangeRate, isSuperAdmin } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);

	const {
		control,
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<PayDebtFormValues>({
		resolver: zodResolver(payDebtFormSchema),
		defaultValues: {
			date: new Date().toISOString().slice(0, 10),
			text: '',
			discount_amount: '0',
			discount_som: '0',
			sum_som: '',
			summ_dollar: '',
			summ_cart: '',
			sum_transfers: '',
			zdacha_sum: '0',
			zdacha_dollar: '0',
			payment_card: '',
		},
	});

	const sumSom = watch('sum_som');
	const summDollar = watch('summ_dollar');
	const summCart = watch('summ_cart');
	const sumTransfers = watch('sum_transfers');
	const discountAmount = watch('discount_amount');
	const discountSom = watch('discount_som');
	const zdachaDollar = watch('zdacha_dollar');
	const zdachaSum = watch('zdacha_sum');
	const paidByCard = needsPaymentCard(summCart);

	const somTotal = (Number(sumSom) || 0) + (Number(summCart) || 0) + (Number(sumTransfers) || 0);
	// Change handed back to the client was not kept as payment, so it is taken off the total (same as the sale modal).
	const allSummDollar = paymentTotalDollar({
		rate,
		dollar: summDollar,
		som: somTotal,
		changeDollar: zdachaDollar,
		changeSom: zdachaSum,
		discountDollar: discountAmount,
		discountSom,
	});
	const currentDebt = Number(client?.total_debt ?? 0);
	const remainingDebt = currentDebt - allSummDollar;

	const payDebtMutation = usePayDebtMutation();

	useEffect(() => {
		if (!open) setFormError('');
	}, [open]);

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});
		if (!rate) {
			setFormError("Dollar kursi yuklanmoqda, birozdan so'ng qayta urinib ko'ring.");
			return;
		}

		try {
			await payDebtMutation.mutateAsync({
				company: companyId,
				client: clientId,
				date: values.date,
				text: values.text?.trim() ?? '',
				exchange_rate: rate,
				discount_amount: Number(values.discount_amount) || 0,
				discount_som: Number(values.discount_som) || 0,
				sum_som: Number(values.sum_som) || 0,
				summ_dollar: Number(values.summ_dollar) || 0,
				summ_cart: Number(values.summ_cart) || 0,
				sum_transfers: Number(values.sum_transfers) || 0,
				payment_card: needsPaymentCard(values.summ_cart) ? Number(values.payment_card) : null,
				zdacha_sum: Number(values.zdacha_sum) || 0,
				zdacha_dollar: Number(values.zdacha_dollar) || 0,
				all_summ_dollar: allSummDollar,
				summa: allSummDollar,
				is_worker: client?.is_worker ?? 0,
			});
			notify({ title: "Qarz to'landi" });
			setOpen(false);
			onPaid?.();
		} catch (err) {
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, "To'lashda xatolik yuz berdi"));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-2xl'>
				<ModalHeader>
					<ModalTitle>Qarz to'lash{client?.fio && `: ${client.fio}`}</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}

						<div className='mb-4 grid grid-cols-2 gap-2 rounded-[3px] bg-ca-silver p-3 text-center text-xs'>
							<div>
								<div className='text-ca-text'>Joriy qarzi ($)</div>
								<div className='font-bold text-ca-red'>{formatNumber(currentDebt, 2)}</div>
							</div>
							<div>
								<div className='text-ca-text'>Qolgan qarz ($)</div>
								<div className={remainingDebt > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
									{formatNumber(remainingDebt, 2)}$
									{rate > 0 && (
										<span className='ml-1 font-normal text-ca-text'>({formatNumber(remainingDebt * rate, 0)})</span>
									)}
								</div>
							</div>
						</div>

						<div className='mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4'>
							<FormField label='Sana' error={errors.date?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='date'
									control={control}
									render={({ field }) => (
										// Only Super Admin may back-date or post-date a payment.
										<DatePicker value={field.value} onChange={field.onChange} disabled={!isSuperAdmin} />
									)}
								/>
							</FormField>
							<FormField label='Jami summa ($)' error={serverErrors.all_summ_dollar ?? serverErrors.exchange_rate} horizontal={false} className='mb-0'>
								<PriceInput value={allSummDollar.toFixed(2)} disabled />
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

						<div className='mb-3 grid grid-cols-4 gap-3'>
							<FormField label='Summa ($)' error={errors.summ_dollar?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='summ_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
							<FormField label="Summa so'm" error={errors.sum_som?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='sum_som'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
							<FormField label='Summa karta' error={errors.summ_cart?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='summ_cart'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
							<FormField label='Summa transfer' error={errors.sum_transfers?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='sum_transfers'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
						</div>

						{paidByCard && (
							<FormField label='Karta' error={errors.payment_card?.message} required horizontal={false} className='mb-3'>
								<Controller
									name='payment_card'
									control={control}
									render={({ field }) => (
										<PaymentCardSelect value={field.value} onChange={field.onChange} />
									)}
								/>
							</FormField>
						)}

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label='Qaytim ($)' horizontal={false} className='mb-0'>
								<Controller
									name='zdacha_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label="Qaytim so'm" horizontal={false} className='mb-0'>
								<Controller
									name='zdacha_sum'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>

						<FormField label='Izoh' horizontal={false} className='mb-0'>
							<Input {...register('text')} />
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={payDebtMutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
