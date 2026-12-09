import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
	Button,
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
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
import { clientService } from '@/services/client/client.service';
import { useClientQuery } from '@/services/client/client.queries';
import { useCurrentCompany } from '@/lib/company';
import {
	useCreateDebtRepaymentMutation,
	useDebtRepaymentQuery,
	useUpdateDebtRepaymentMutation,
} from '@/services/debt-repayment/debt-repayment.queries';
import type { DebtRepayment, DebtRepaymentPayload } from '@/services/debt-repayment/debt-repayment.types';
import { getApiErrorMessage } from '@/lib/errors';
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';

const debtRepaymentFormSchema = z
	.object({
	client: z.string().min(1, 'Mijoz tanlanishi shart'),
	date: z.string().min(1, 'Sana kiritilishi shart'),
	text: z.string().optional(),
	exchange_rate: z.string().optional(),
	discount_amount: z.string().optional(),
	sum_som: z.string().min(1, 'Qiymat kiritilishi shart'),
	summ_dollar: z.string().min(1, 'Qiymat kiritilishi shart'),
	summ_cart: z.string().min(1, 'Qiymat kiritilishi shart'),
	sum_transfers: z.string().min(1, 'Qiymat kiritilishi shart'),
	zdacha_sum: z.string().optional(),
	zdacha_dollar: z.string().optional(),
	all_summ_dollar: z.string().min(1, 'Umumiy summa kiritilishi shart'),
	payment_card: z.string(),
	})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.summ_cart, values.sum_transfers) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type DebtRepaymentFormValues = z.infer<typeof debtRepaymentFormSchema>;

interface DebtRepaymentFormModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	mode: 'create' | 'edit';
	item?: DebtRepayment;
	/** Pre-selects the client (create mode only), e.g. when opened from the order page for a chosen client. */
	initialClientId?: number;
}

/** Zero amounts show as an empty field. */
const amountOrEmpty = (value: string | number) => (Number(value) ? String(value) : '');

function toFormValues(item: DebtRepayment): DebtRepaymentFormValues {
	return {
		client: item.client ? String(item.client) : '',
		date: item.date,
		text: item.text ?? '',
		exchange_rate: String(item.exchange_rate),
		discount_amount: String(item.discount_amount),
		sum_som: amountOrEmpty(item.sum_som),
		summ_dollar: amountOrEmpty(item.summ_dollar),
		summ_cart: amountOrEmpty(item.summ_cart),
		sum_transfers: amountOrEmpty(item.sum_transfers),
		zdacha_sum: String(item.zdacha_sum),
		zdacha_dollar: String(item.zdacha_dollar),
		all_summ_dollar: String(item.all_summ_dollar),
		payment_card: item.payment_card ? String(item.payment_card) : '',
	};
}

export default function DebtRepaymentFormModal({
	open,
	setOpen,
	mode,
	item,
	initialClientId,
}: DebtRepaymentFormModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const { companyId, exchangeRate: companyExchangeRate } = useCurrentCompany();

	const repaymentQuery = useDebtRepaymentQuery(mode === 'edit' ? item?.id : undefined);
	const currentItem = repaymentQuery.data ?? item;

	const companyRate = Number(companyExchangeRate?.dollar ?? 0);

	const {
		control,
		register,
		handleSubmit,
		watch,
		setValue,
		reset,
		formState: { errors },
	} = useForm<DebtRepaymentFormValues>({
		resolver: zodResolver(debtRepaymentFormSchema),
		defaultValues:
			mode === 'edit' && item
				? toFormValues(item)
				: {
						client: initialClientId ? String(initialClientId) : '',
						date: new Date().toISOString().slice(0, 10),
						text: '',
						exchange_rate: '',
						discount_amount: '0',
						sum_som: '',
						summ_dollar: '',
						summ_cart: '',
						sum_transfers: '',
						zdacha_sum: '0',
						zdacha_dollar: '0',
						all_summ_dollar: '',
						payment_card: '',
					},
	});

	useEffect(() => {
		if (mode === 'edit' && repaymentQuery.data) {
			reset(toFormValues(repaymentQuery.data));
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [mode, repaymentQuery.data]);

	const clientValue = watch('client');
	const clientDetailQuery = useClientQuery(clientValue ? Number(clientValue) : undefined);

	useEffect(() => {
		if (mode === 'create' && companyRate > 0) {
			setValue('exchange_rate', String(companyRate));
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [mode, companyRate]);

	const sumSom = watch('sum_som');
	const summDollar = watch('summ_dollar');
	const summCart = watch('summ_cart');
	const sumTransfers = watch('sum_transfers');
	const discountAmount = watch('discount_amount');
	const exchangeRate = watch('exchange_rate');
	const zdachaSum = watch('zdacha_sum');
	const zdachaDollar = watch('zdacha_dollar');
	const paidByCard = needsPaymentCard(summCart, sumTransfers);

	useEffect(() => {
		const rate = Number(exchangeRate) || 0;
		const somTotal = (Number(sumSom) || 0) + (Number(summCart) || 0) + (Number(sumTransfers) || 0);
		// Change handed back to the client was not kept as payment, so it is taken off the total (same as the sale modal).
		const changeDollar = (Number(zdachaDollar) || 0) + (rate > 0 ? (Number(zdachaSum) || 0) / rate : 0);
		const total =
			(rate > 0 ? somTotal / rate : 0) + (Number(summDollar) || 0) + (Number(discountAmount) || 0) - changeDollar;
		setValue('all_summ_dollar', total.toFixed(2));
	}, [sumSom, summDollar, summCart, sumTransfers, discountAmount, zdachaSum, zdachaDollar, exchangeRate, setValue]);

	const createMutation = useCreateDebtRepaymentMutation();
	const updateMutation = useUpdateDebtRepaymentMutation();
	const isSaving = createMutation.isPending || updateMutation.isPending;

	const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await clientService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		const company = item?.company ?? companyId ?? undefined;
		if (!company) {
			setFormError('Tashkilot topilmadi');
			return;
		}

		const totalDebt = Number(clientDetailQuery.data?.total_debt ?? item?.total_debt) || 0;
		const allSummDollar = Number(values.all_summ_dollar) || 0;

		const payload: DebtRepaymentPayload = {
			client: Number(values.client),
			is_worker: item?.is_worker ?? null,
			date: values.date,
			text: values.text?.trim() ?? '',
			exchange_rate: Number(values.exchange_rate) || companyRate || 0,
			discount_amount: Number(values.discount_amount) || 0,
			sum_som: Number(values.sum_som) || 0,
			summ_dollar: Number(values.summ_dollar) || 0,
			summ_cart: Number(values.summ_cart) || 0,
			sum_transfers: Number(values.sum_transfers) || 0,
			payment_card: needsPaymentCard(values.summ_cart, values.sum_transfers) ? Number(values.payment_card) : null,
			zdacha_sum: Number(values.zdacha_sum) || 0,
			zdacha_dollar: Number(values.zdacha_dollar) || 0,
			all_summ_dollar: allSummDollar,
			summa: allSummDollar,
			total_debt: totalDebt,
			total_debt_old: Number(item?.total_debt_old ?? totalDebt) || 0,
			is_delete: 0,
			company,
		};

		try {
			if (mode === 'edit' && item) {
				await updateMutation.mutateAsync({ id: item.id, payload });
				notify({ title: "To'lov yangilandi" });
			} else {
				await createMutation.mutateAsync(payload);
				notify({ title: "To'lov qo'shildi" });
			}
			setOpen(false);
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-2xl'>
				<ModalHeader>
					<ModalTitle>{mode === 'edit' ? "To'lovni tahrirlash" : "To'lov qo'shish"}</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
								{formError}
							</div>
						)}
						{companyRate > 0 && (
							<div className='mb-4 rounded border border-ca-theme/30 bg-ca-theme/5 px-4 py-2 text-center text-sm font-semibold text-ca-theme'>
								Joriy dollar kursi: {companyRate.toLocaleString('ru-RU')} so'm
							</div>
						)}
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Mijoz'
								error={errors.client?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='client'
									control={control}
									render={({ field }) => (
										<Combobox
											value={field.value}
											onChange={field.onChange}
											loadOptions={loadClientOptions}
											selectedLabel={currentItem?.client_detail?.fio ?? clientDetailQuery.data?.fio}
											placeholder='Tanlang...'
											searchPlaceholder='Mijoz qidirish...'
											disabled={mode === 'edit'}
										/>
									)}
								/>
							</FormField>
							<FormField
								label='Sana'
								error={errors.date?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='date'
									control={control}
									render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label="Naqd (so'mda)"
								error={errors.sum_som?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='sum_som'
									control={control}
									render={({ field }) => (
										<PriceInput value={field.value} onChange={field.onChange} placeholder='0' />
									)}
								/>
							</FormField>
							<FormField
								label='Summa dollarda ($)'
								error={errors.summ_dollar?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='summ_dollar'
									control={control}
									render={({ field }) => (
										<PriceInput value={field.value} onChange={field.onChange} placeholder='0' />
									)}
								/>
							</FormField>
						</div>
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Karta orqali'
								error={errors.summ_cart?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='summ_cart'
									control={control}
									render={({ field }) => (
										<PriceInput value={field.value} onChange={field.onChange} placeholder='0' />
									)}
								/>
							</FormField>
							<FormField
								label="O'tkazma orqali"
								error={errors.sum_transfers?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='sum_transfers'
									control={control}
									render={({ field }) => (
										<PriceInput value={field.value} onChange={field.onChange} placeholder='0' />
									)}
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
											savedCardId={currentItem?.payment_card}
											savedCardDetail={currentItem?.payment_card_detail}
										/>
									)}
								/>
							</FormField>
						)}
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField label="Qaytim (so'mda)" horizontal={false} className='mb-0'>
								<Controller
									name='zdacha_sum'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label='Qaytim (dollarda)' horizontal={false} className='mb-0'>
								<Controller
									name='zdacha_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>
						<div className='mb-3 grid grid-cols-2 gap-3'>
							<FormField
								label='Jami chegirma ($)'
								error={errors.discount_amount?.message}
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='discount_amount'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField
								label='Umumiy summa ($)'
								error={errors.all_summ_dollar?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='all_summ_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} disabled />}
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
						<Button type='submit' variant='success' loading={isSaving}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
