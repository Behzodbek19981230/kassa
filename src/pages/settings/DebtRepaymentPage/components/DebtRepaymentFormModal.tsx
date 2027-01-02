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
import { useClientQuery } from '@/services/client/client.queries';
import { useCurrentCompany } from '@/lib/company';
import {
	useDebtRepaymentQuery,
	useUpdateDebtRepaymentMutation,
} from '@/services/debt-repayment/debt-repayment.queries';
import type { DebtRepayment, DebtRepaymentPayload } from '@/services/debt-repayment/debt-repayment.types';
import { type DiscountErrors, getApiErrorMessage, getDiscountErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { paymentTotalDollar } from '@/lib/discount';
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';

const debtRepaymentFormSchema = z
	.object({
	date: z.string().min(1, 'Sana kiritilishi shart'),
	text: z.string().optional(),
	discount_amount: z.string().optional(),
	discount_som: z.string().optional(),
	sum_som: z.string().trim().min(1, "Summa so'm kiritilishi shart"),
	summ_dollar: z.string().trim().min(1, "Summa ($) kiritilishi shart"),
	summ_cart: z.string().trim().min(1, "Summa karta kiritilishi shart"),
	sum_transfers: z.string().trim().min(1, "Summa transfer kiritilishi shart"),
	zdacha_sum: z.string().optional(),
	zdacha_dollar: z.string().optional(),
	payment_card: z.string(),
	})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.summ_cart) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type DebtRepaymentFormValues = z.infer<typeof debtRepaymentFormSchema>;

interface DebtRepaymentFormModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: DebtRepayment;
}

/** Zero amounts show as an empty field. */
const amountOrEmpty = (value: string | number) => (Number(value) ? String(value) : '');

function toFormValues(item: DebtRepayment): DebtRepaymentFormValues {
	return {
		date: item.date,
		text: item.text ?? '',
		discount_amount: String(item.discount_amount),
		discount_som: String(Number(item.discount_som) || 0),
		sum_som: amountOrEmpty(item.sum_som),
		summ_dollar: amountOrEmpty(item.summ_dollar),
		summ_cart: amountOrEmpty(item.summ_cart),
		sum_transfers: amountOrEmpty(item.sum_transfers),
		zdacha_sum: String(item.zdacha_sum),
		zdacha_dollar: String(item.zdacha_dollar),
		payment_card: item.payment_card ? String(item.payment_card) : '',
	};
}

/** Edits a debt payment; laid out like "Qarz to'lash" on the order page (PayDebtModal). */
export default function DebtRepaymentFormModal({ open, setOpen, item }: DebtRepaymentFormModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const [serverErrors, setServerErrors] = useState<DiscountErrors>({});
	const { companyId, exchangeRate: companyExchangeRate, isSuperAdmin } = useCurrentCompany();

	const repaymentQuery = useDebtRepaymentQuery(item.id);
	const currentItem = repaymentQuery.data ?? item;
	const { data: client } = useClientQuery(item.client);

	// The payment keeps the rate it was made at.
	const rate = Number(currentItem.exchange_rate) || Number(companyExchangeRate?.dollar ?? 0);

	const {
		control,
		register,
		handleSubmit,
		watch,
		reset,
		formState: { errors },
	} = useForm<DebtRepaymentFormValues>({
		resolver: zodResolver(debtRepaymentFormSchema),
		defaultValues: toFormValues(item),
	});

	useEffect(() => {
		if (repaymentQuery.data) reset(toFormValues(repaymentQuery.data));
	}, [repaymentQuery.data, reset]);

	const sumSom = watch('sum_som');
	const summDollar = watch('summ_dollar');
	const summCart = watch('summ_cart');
	const sumTransfers = watch('sum_transfers');
	const discountAmount = watch('discount_amount');
	const discountSom = watch('discount_som');
	const zdachaSum = watch('zdacha_sum');
	const zdachaDollar = watch('zdacha_dollar');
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
	// The client's debt just before this payment: their current debt already has the payment taken off.
	const oldDebt = Number(currentItem.total_debt_old) || 0;
	const remainingDebt = oldDebt - allSummDollar;

	const updateMutation = useUpdateDebtRepaymentMutation();

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		setServerErrors({});
		const company = item.company ?? companyId;
		if (!company) {
			setFormError('Tashkilot topilmadi');
			return;
		}

		const totalDebt = Number(client?.total_debt ?? item.total_debt) || 0;

		const payload: DebtRepaymentPayload = {
			client: item.client,
			is_worker: currentItem.is_worker ?? null,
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
			total_debt: totalDebt,
			total_debt_old: oldDebt,
			is_delete: 0,
			company,
		};

		try {
			await updateMutation.mutateAsync({ id: item.id, payload });
			notify({ title: "To'lov yangilandi" });
			setOpen(false);
		} catch (err) {
			setServerErrors(getDiscountErrors(err));
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-2xl'>
				<ModalHeader>
					<ModalTitle>Qarz to'lovini tahrirlash{currentItem.client_detail?.fio && `: ${currentItem.client_detail.fio}`}</ModalTitle>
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
								<div className='text-ca-text'>Eski qarz ($)</div>
								<div className='font-bold text-ca-red'>{formatNumber(oldDebt, 2)}</div>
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
										<PaymentCardSelect
											value={field.value}
											onChange={field.onChange}
											savedCardId={currentItem.payment_card}
											savedCardDetail={currentItem.payment_card_detail}
										/>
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
						<Button type='submit' variant='success' loading={updateMutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
