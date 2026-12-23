import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaUndo } from 'react-icons/fa';
import { z } from 'zod';
import {
	Button,
	Checkbox,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
	Textarea,
} from '@/components/ui';
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber, roundMoney } from '@/lib/number';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';
import { useVozvratConfirmMutation } from '@/services/vozvrat/vozvrat.queries';
import type { VozvratCartItemInput } from '@/services/vozvrat/vozvrat.types';

const confirmVozvratFormSchema = z.object({
	sum_dollar: z.string().optional(),
	sum_som: z.string().optional(),
	sum_cart: z.string().optional(),
	payment_card: z.string(),
	comment: z.string().optional(),
	confirmation: z.boolean(),
})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.sum_cart) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type ConfirmVozvratFormValues = z.infer<typeof confirmVozvratFormSchema>;

interface ConfirmVozvratModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	companyId: number;
	clientId: number;
	date: string;
	items: VozvratCartItemInput[];
	totalProductSum: number;
	exchangeRate: number;
	oldDebt: number;
	onConfirmed: (message: string) => void;
}

export default function ConfirmVozvratModal({
	open,
	setOpen,
	companyId,
	clientId,
	date,
	items,
	totalProductSum,
	exchangeRate,
	oldDebt,
	onConfirmed,
}: ConfirmVozvratModalProps) {
	const [formError, setFormError] = useState('');

	const rate = exchangeRate;

	const { control, register, handleSubmit, watch, formState: { errors } } = useForm<ConfirmVozvratFormValues>({
		resolver: zodResolver(confirmVozvratFormSchema),
		defaultValues: {
			sum_dollar: '',
			sum_som: '',
			sum_cart: '',
			payment_card: '',
			comment: '',
			confirmation: true,
		},
	});

	const sumDollar = watch('sum_dollar');
	const sumSom = watch('sum_som');
	const sumCart = watch('sum_cart');

	const somTotal = (Number(sumSom) || 0) + (Number(sumCart) || 0);
	const allSummDollar = (Number(sumDollar) || 0) + (rate > 0 ? somTotal / rate : 0);
	const newDebt = oldDebt - (totalProductSum - allSummDollar);

	const confirmMutation = useVozvratConfirmMutation();

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		try {
			const result = await confirmMutation.mutateAsync({
				company: companyId,
				client: clientId,
				date,
				all_summ_dollar: roundMoney(allSummDollar),
				sum_dollar: Number(values.sum_dollar) || 0,
				sum_som: Number(values.sum_som) || 0,
				sum_cart: Number(values.sum_cart) || 0,
				payment_card: needsPaymentCard(values.sum_cart) ? Number(values.payment_card) : null,
				comment: values.comment?.trim(),
				confirmation: values.confirmation,
				items,
			});
			onConfirmed(result.message);
			setOpen(false);
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Vozvratni saqlashda xatolik yuz berdi'));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-xl'>
				<ModalHeader>
					<ModalTitle>Vozvratni tasdiqlash</ModalTitle>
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
								<div className='text-ca-text'>Mahsulot summasi ($)</div>
								<div className='font-bold text-ca-red'>{formatNumber(totalProductSum, 2)}</div>
							</div>
							<div>
								<div className='text-ca-text'>Eski qarz ($)</div>
								<div className='font-bold text-ca-heading'>{formatNumber(oldDebt, 2)}</div>
							</div>
							<div>
								<div className='text-ca-text'>Yangi qarz ($)</div>
								<div className={newDebt > 0 ? 'font-bold text-ca-red' : 'font-bold text-ca-green'}>
									{formatNumber(newDebt, 2)}
								</div>
							</div>
						</div>

						<FormField label='Jami qaytarilgan summa ($)' horizontal={false} className='mb-3'>
							<PriceInput value={formatNumber(allSummDollar, 2)} disabled />
						</FormField>

						<div className='mb-3 grid grid-cols-3 gap-3'>
							<FormField label='Summa dollarda ($)' horizontal={false} className='mb-0'>
								<Controller
									name='sum_dollar'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label="Summa so'mda" horizontal={false} className='mb-0'>
								<Controller
									name='sum_som'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
							<FormField label='Summa kartada' horizontal={false} className='mb-0'>
								<Controller
									name='sum_cart'
									control={control}
									render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						</div>

						{needsPaymentCard(sumCart) && (
							<FormField
								label='Qaysi kartadan'
								error={errors.payment_card?.message}
								required
								horizontal={false}
								className='mb-3'
							>
								<Controller
									name='payment_card'
									control={control}
									render={({ field }) => <PaymentCardSelect value={field.value} onChange={field.onChange} />}
								/>
							</FormField>
						)}

						<FormField label='Izoh' horizontal={false} className='mb-4'>
							<Textarea rows={2} {...register('comment')} />
						</FormField>

						<Controller
							name='confirmation'
							control={control}
							render={({ field }) => (
								<Checkbox label='Tasdiqlash:' checked={field.value} onCheckedChange={field.onChange} inline />
							)}
						/>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='danger' loading={confirmMutation.isPending}>
							<FaUndo className='mr-1.5' /> Vozvrat qilish
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
