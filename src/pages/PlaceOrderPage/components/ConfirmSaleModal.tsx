import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaCashRegister } from 'react-icons/fa';
import { z } from 'zod';
import {
	Button,
	Checkbox,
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
import { type DiscountErrors, getApiErrorMessage, getBelowWorkerPriceError, getDiscountErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { paymentTotalDollar } from '@/lib/discount';
import { useConfirmSaleMutation } from '@/services/order-cart/order-cart.queries';
import type { ConfirmSaleSummary } from '@/services/order-cart/order-cart.types';
import { useCurrentCompany } from '@/lib/company';
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';

const confirmSaleFormSchema = z
	.object({
	date: z.string().min(1, 'Sana kiritilishi shart'),
	discount_amount: z.string().optional(),
	discount_som: z.string().optional(),
	sum_dollar: z.string().trim().min(1, "To'langan summa ($) kiritilishi shart"),
	sum_som: z.string().trim().min(1, "Summa so'mda kiritilishi shart"),
	sum_cart: z.string().trim().min(1, "Summa kartada kiritilishi shart"),
	sum_transfers: z.string().trim().min(1, "Summa transferda kiritilishi shart"),
	zdacha_dollar: z.string().optional(),
	zdacha_sum: z.string().optional(),
	driver_info: z.string().optional(),
	comment: z.string().optional(),
	order_account_status: z.boolean(),
	fast_order: z.boolean(),
	payment_card: z.string(),
	})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.sum_cart) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type ConfirmSaleFormValues = z.infer<typeof confirmSaleFormSchema>;

interface ConfirmSaleModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	companyId: number;
	clientId: number;
	cartCount: number;
	allSummDollar: number;
	onConfirmed: (summary: ConfirmSaleSummary) => void;
	/** Cart line ids the server refused as below the worker price (empty on a new attempt). */
	onBelowWorkerPrice: (cartDraftIds: number[]) => void;
	cancelLabel?: string;
}

export default function ConfirmSaleModal({
	open,
	setOpen,
	companyId,
	clientId,
	cartCount,
	allSummDollar,
	onConfirmed,
	onBelowWorkerPrice,
	cancelLabel = 'Bekor qilish',
}: ConfirmSaleModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});

	const { exchangeRate, isSuperAdmin } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);

	const {
		control,
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<ConfirmSaleFormValues>({
		resolver: zodResolver(confirmSaleFormSchema),
		defaultValues: {
			date: new Date().toISOString().slice(0, 10),
			discount_amount: '0',
			discount_som: '0',
			sum_dollar: '',
			sum_som: '',
			sum_cart: '',
			sum_transfers: '',
			zdacha_dollar: '0',
			zdacha_sum: '0',
			driver_info: '',
			comment: '',
			order_account_status: true,
			fast_order: false,
			payment_card: '',
		},
	});

	const discountAmount = watch('discount_amount');
	const discountSom = watch('discount_som');
	const sumDollar = watch('sum_dollar');
	const sumSom = watch('sum_som');
	const sumCart = watch('sum_cart');
	const sumTransfers = watch('sum_transfers');
	const zdachaDollar = watch('zdacha_dollar');
	const zdachaSum = watch('zdacha_sum');
	const paidByCard = needsPaymentCard(sumCart);

	// Som, card and transfer amounts are in so'm, so they are converted to dollars by the rate.
	const somTotal = (Number(sumSom) || 0) + (Number(sumCart) || 0) + (Number(sumTransfers) || 0);
	// Change handed back to the client was not kept as payment, so it is taken off the covered total.
	const coveredDollar = paymentTotalDollar({
		rate,
		dollar: sumDollar,
		som: somTotal,
		changeDollar: zdachaDollar,
		changeSom: zdachaSum,
		discountDollar: discountAmount,
		discountSom,
	});
	const remaining = allSummDollar - coveredDollar;

	const confirmSaleMutation = useConfirmSaleMutation();

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});
		if (!rate) {
			setFormError("Dollar kursi yuklanmoqda, birozdan so'ng qayta urinib ko'ring.");
			return;
		}

		onBelowWorkerPrice([]);
		try {
			const result = await confirmSaleMutation.mutateAsync({
				company: companyId,
				client: clientId,
				date: values.date,
				exchange_rate: rate,
				discount_amount: values.discount_amount || '0',
				discount_som: values.discount_som || '0',
				all_summ_dollar: String(coveredDollar),
				sum_dollar: values.sum_dollar || '0',
				sum_som: values.sum_som || '0',
				sum_cart: values.sum_cart || '0',
				sum_transfers: values.sum_transfers || '0',
				payment_card: needsPaymentCard(values.sum_cart) ? Number(values.payment_card) : null,
				zdacha_dollar: values.zdacha_dollar || '0',
				zdacha_sum: values.zdacha_sum || '0',
				driver_info: values.driver_info?.trim(),
				comment: values.comment?.trim(),
				order_account_status: values.order_account_status,
				fast_order: values.fast_order,
			});
			notify({ title: 'Buyurtma tasdiqlandi' });
			setOpen(false);
			onConfirmed(result.summary);
		} catch (err) {
			const belowPrice = getBelowWorkerPriceError(err);
			if (belowPrice) onBelowWorkerPrice(belowPrice.items.flatMap((item) => item.cart_draft ?? []));
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, 'Tasdiqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-2xl'>
				<ModalHeader>
					<ModalTitle>Sotish</ModalTitle>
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
								<div className='text-ca-text'>Jami ($)</div>
								<div className='font-bold text-ca-red'>
									{formatNumber(allSummDollar, 2)}$
									{rate > 0 && (
										<span className='ml-1 font-normal text-ca-text'>
											({formatNumber(allSummDollar * rate, 0)})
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
									render={({ field }) => (
										// Only Super Admin may back-date or post-date a sale.
										<DatePicker value={field.value} onChange={field.onChange} disabled={!isSuperAdmin} />
									)}
								/>
							</FormField>
							<FormField label='Dollar kursi' error={serverErrors.exchange_rate} horizontal={false} className='mb-0'>
								<PriceInput value={rate ? String(rate) : ''} disabled />
							</FormField>
						</div>

						<div className='mb-3 grid grid-cols-3 gap-3'>
							<FormField label='Jami summa ($)' error={serverErrors.all_summ_dollar} horizontal={false} className='mb-0'>
								<PriceInput value={String(coveredDollar)} disabled />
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

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label="To'langan summa ($)" error={errors.sum_dollar?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='sum_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
							<FormField label="Summa so'mda" error={errors.sum_som?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='sum_som'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
						</div>

						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label='Summa kartada' error={errors.sum_cart?.message} required horizontal={false} className='mb-0'>
								<Controller
									name='sum_cart'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
								/>
							</FormField>
							<FormField label='Summa transferda' error={errors.sum_transfers?.message} required horizontal={false} className='mb-0'>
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

						<FormField label="Haydovchi ma'lumotlari" horizontal={false} className='mb-3'>
							<Input {...register('driver_info')} />
						</FormField>

						<FormField label='Izoh' horizontal={false} className='mb-4'>
							<Textarea rows={2} {...register('comment')} />
						</FormField>

						<div className='flex items-center gap-6'>
							<Controller
								name='order_account_status'
								control={control}
								render={({ field }) => (
									<Checkbox
										label='Tasdiqlash:'
										checked={field.value}
										onCheckedChange={field.onChange}
										inline
									/>
								)}
							/>
							<Controller
								name='fast_order'
								control={control}
								render={({ field }) => (
									<Checkbox
										label='Tezda tayyorlash:'
										checked={field.value}
										onCheckedChange={field.onChange}
										inline
									/>
								)}
							/>
						</div>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							{cancelLabel}
						</Button>
						<Button type='submit' variant='danger' loading={confirmSaleMutation.isPending}>
							<FaCashRegister className='mr-1.5' /> Sotishni tasdiqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
