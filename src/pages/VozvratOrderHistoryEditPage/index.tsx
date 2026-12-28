import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaArrowLeft, FaExclamationTriangle, FaSave } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import {
	Button,
	Checkbox,
	DatePicker,
	FormField,
	Input,
	PriceInput,
	useNotification,
} from '@/components/ui';
import PaymentCardSelect from '@/components/PaymentCardSelect';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { generateId } from '@/lib/utils';
import VozvratProductRow, {
	emptyVozvratRow,
	type VozvratRowValue,
} from '@/pages/VozvratOrderHistoryEditPage/components/VozvratProductRow';
import ResendReceiptsModal from '@/pages/TelegramReceiptsPage/components/ResendReceiptsModal';
import { companyService } from '@/services/company/company.service';
import { telegramReceiptService } from '@/services/telegram-receipt/telegram-receipt.service';
import type { TelegramReceiptRow } from '@/services/telegram-receipt/telegram-receipt.types';
import {
	useUpdateVozvratSaleMutation,
	useVozvratOrderProductsQuery,
	useVozvratOrderQuery,
} from '@/services/vozvrat/vozvrat.queries';
import { needsPaymentCard } from '@/services/payment-card/payment-card.options';
import { resolveStockId } from '@/services/sklad-product/catalog-stock';
import type { VozvratProductItem, VozvratUpdateVozvratItemPayload } from '@/services/vozvrat/vozvrat.types';
import { formatDate } from '@/lib/date';

const editVozvratFormSchema = z.object({
	date: z.string().min(1, 'Sana kiritilishi shart'),
	sum_dollar: z.string().optional(),
	sum_som: z.string().optional(),
	sum_cart: z.string().optional(),
	payment_card: z.string(),
	comment: z.string().trim().min(1, 'Izoh kiritilishi shart'),
	confirmation: z.boolean(),
})
	.superRefine((values, ctx) => {
		if (needsPaymentCard(values.sum_cart) && !values.payment_card) {
			ctx.addIssue({ code: 'custom', path: ['payment_card'], message: 'Karta tanlanishi shart' });
		}
	});

type EditVozvratFormValues = z.infer<typeof editVozvratFormSchema>;

/** "0.00" -> "0", "12.50" -> "12.5"; empty values become "0". */
const plainNumber = (value?: string | number | null) => String(Number(value) || 0);

type EditableVozvratRow = VozvratRowValue;

/**
 * The old receipt still in the client's chat after an edit, to offer sending a new one. Null when there is none, or
 * when the company sends vozvrat receipts automatically (asking too would send it twice).
 */
async function findOutdatedReceipt(vozvratId: number, companyId: number): Promise<TelegramReceiptRow | null> {
	try {
		const [rows, company] = await Promise.all([
			telegramReceiptService.statuses('vozvrat', [vozvratId]),
			// Not every role may read the company; a receipt being sent automatically is then `queued`, not `sent`.
			companyService.get(companyId).catch(() => null),
		]);
		if (company?.is_vozvrat_sent_avto_telegram) return null;
		return rows.find((row) => row.id === vozvratId && row.state === 'sent' && row.can_send) ?? null;
	} catch {
		// The vozvrat is saved either way; the receipt can still be sent from the list.
		return null;
	}
}

export default function VozvratOrderHistoryEditPage() {
	const navigate = useNavigate();
	const { id } = useParams();
	const vozvratId = id ? Number(id) : undefined;
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canEditRecord, isSuperAdmin, canSendTelegramReceipts } = usePermissions();
	const [formError, setFormError] = useState('');
	const [outdatedReceipt, setOutdatedReceipt] = useState<TelegramReceiptRow | null>(null);

	useEffect(() => {
		if (!canWrite) navigate('/vozvrat-order-history', { replace: true });
	}, [canWrite, navigate]);

	const { data: item, isLoading, isError } = useVozvratOrderQuery(vozvratId);
	const { data: productsData } = useVozvratOrderProductsQuery(vozvratId);

	useEffect(() => {
		if (item && !canEditRecord(item)) navigate('/vozvrat-order-history', { replace: true });
	}, [item, canEditRecord, navigate]);

	const [rows, setRows] = useState<EditableVozvratRow[]>([]);
	const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
	const [resolvedByKey, setResolvedByKey] = useState<Record<string | number, VozvratProductItem | undefined>>({});
	const [fallbackByKey, setFallbackByKey] = useState<Record<string | number, VozvratProductItem>>({});

	useEffect(() => {
		if (!productsData) return;
		const items = productsData.products.groups.flatMap((g) => g.items);
		const fallbacks: Record<string | number, VozvratProductItem> = {};
		setRows(
			items.map((productItem) => {
				const key = generateId();
				fallbacks[key] = {
					warehouse: productItem.warehouse,
					sklad_product: productItem.sklad_product,
					brand: productItem.brand,
					brand_name: productItem.brand_name,
					product_category: productItem.product_category,
					product_category_name: productItem.product_category_name,
					size: Number(productItem.size),
					type: productItem.type,
					type_name: productItem.type_name,
					type_sklad: productItem.type_sklad,
					type_sklad_name: productItem.type_sklad_name,
					order_date: '',
					order_date_label: '',
					remaining_count: productItem.count,
					price_dollar: Number(productItem.price),
					price_som: Number(productItem.price_som),
				};
				return {
					key,
					variantKey: `${productItem.brand}-${productItem.product_category}-${productItem.size}-${productItem.type}`,
					locationKey: String(productItem.type_sklad),
					count: productItem.count,
					price: String(productItem.price),
				};
			}),
		);
		setFallbackByKey(fallbacks);
	}, [productsData]);

	const updateRow = (index: number, next: EditableVozvratRow) => {
		setRows((prev) => prev.map((row, i) => (i === index ? next : row)));
	};
	const addRow = () => setRows((prev) => [...prev, emptyVozvratRow()]);
	const removeRow = (index: number) => {
		setRows((prev) => prev.filter((_, i) => i !== index));
	};

	const rowsTotal = rows.reduce((sum, row) => sum + (Number(row.count) || 0) * (Number(row.price) || 0), 0);

	function handleResolve(key: string | number, row: VozvratProductItem | undefined) {
		setResolvedByKey((prev) => {
			if (prev[key] === row) return prev;
			return { ...prev, [key]: row };
		});
	}

	const {
		control,
		register,
		handleSubmit,
		watch,
		formState: { errors },
	} = useForm<EditVozvratFormValues>({
		resolver: zodResolver(editVozvratFormSchema),
		values: item
			? {
					date: item.date,
					sum_dollar: plainNumber(item.sum_dollar),
					sum_som: plainNumber(item.sum_som),
					sum_cart: plainNumber(item.sum_cart),
					payment_card: item.payment_card ? String(item.payment_card) : '',
					comment: item.comment ?? '',
					confirmation: Boolean(item.confirmation),
				}
			: undefined,
	});

	const paidByCard = needsPaymentCard(watch('sum_cart'));

	const updateVozvratMutation = useUpdateVozvratSaleMutation();
	const [isCheckingReceipt, setIsCheckingReceipt] = useState(false);
	const isSaving = updateVozvratMutation.isPending || isCheckingReceipt;

	const onSubmit = handleSubmit(async (values) => {
		if (!item) return;
		setFormError('');

		const rowErrs: Record<number, string> = {};
		rows.forEach((row, i) => {
			if (!row.variantKey || !row.locationKey || !row.price || !row.count) {
				rowErrs[i] = "Barcha maydonlar to'ldirilishi shart";
			} else if (!resolvedByKey[row.key]) {
				rowErrs[i] = 'Bu tovar mijozda topilmadi';
			}
		});
		if (Object.keys(rowErrs).length) {
			setRowErrors(rowErrs);
			setFormError("Mahsulotlar bo'limida xatolik bor");
			return;
		}
		setRowErrors({});

		// Each returned line goes back to the stock row it was sold from.
		let skladProducts: (number | null)[];
		try {
			skladProducts = await Promise.all(
				rows.map((row) => {
					const resolved = resolvedByKey[row.key]!;
					return resolveStockId(resolved.sklad_product, resolved.warehouse, resolved.type_sklad);
				}),
			);
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Sklad qoldig'ini qidirishda xatolik yuz berdi"));
			return;
		}

		const items: VozvratUpdateVozvratItemPayload[] = rows.map((row, index) => {
			const resolved = resolvedByKey[row.key]!;
			return {
				warehouse: resolved.warehouse,
				sklad_product: skladProducts[index],
				brand: resolved.brand,
				product_category: resolved.product_category,
				size: resolved.size,
				type: resolved.type,
				type_sklad: resolved.type_sklad,
				count: row.count ?? 0,
				price: row.price,
			};
		});

		try {
			await updateVozvratMutation.mutateAsync({
				id: item.id,
				payload: {
					date: values.date,
					all_summ_dollar: item.all_summ_dollar,
					sum_dollar: values.sum_dollar || '0',
					sum_som: values.sum_som || '0',
					sum_cart: values.sum_cart || '0',
					payment_card: needsPaymentCard(values.sum_cart) ? Number(values.payment_card) : null,
					comment: values.comment?.trim(),
					// Only a Super Admin may confirm, and a confirmed vozvrat stays confirmed.
					confirmation: item.confirmation || (isSuperAdmin && values.confirmation),
					items,
				},
			});

			notify({ title: 'Vozvrat buyurtma yangilandi' });
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Yangilashda xatolik yuz berdi'));
			return;
		}

		if (canSendTelegramReceipts) {
			setIsCheckingReceipt(true);
			const receipt = await findOutdatedReceipt(item.id, item.company);
			setIsCheckingReceipt(false);
			if (receipt) {
				setOutdatedReceipt(receipt);
				return;
			}
		}
		navigate(-1);
	});

	if (isLoading) {
		return <div className='p-5 text-center text-ca-text'>Yuklanmoqda...</div>;
	}

	if (isError || !item) {
		return (
			<div className='flex items-center justify-center gap-2 p-5 text-ca-red'>
				<FaExclamationTriangle /> Vozvrat buyurtma topilmadi
			</div>
		);
	}

	return (
		<>
			<div className='mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] bg-ca-theme px-4 py-3 text-white'>
				<h4 className='text-sm font-normal'>
					<span className='font-semibold'>{item.client_detail?.fio}</span> ning {formatDate(item.date)} sanadagi vozvrat
					buyurtmasini o'zgartirish
				</h4>
				<Button type='button' variant='warning' size='sm' onClick={() => navigate(-1)}>
					<FaArrowLeft className='mr-1.5' /> Orqaga qaytish
				</Button>
			</div>

			<form onSubmit={onSubmit} noValidate>
				<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5 shadow-sm'>
					{formError && (
						<div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
							{formError}
						</div>
					)}

					<div className='mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4'>
						<FormField label='Mijoz' horizontal={false} className='mb-0'>
							<Input value={item.client_detail?.fio ?? ''} disabled />
						</FormField>
						<FormField label='Eski Qarz ($)' horizontal={false} className='mb-0'>
							<Input value={formatNumber(item.old_total_debt, 2)} disabled />
						</FormField>
						<FormField label='Sana' error={errors.date?.message} required horizontal={false} className='mb-0'>
							<Controller
								name='date'
								control={control}
								render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
							/>
						</FormField>
						<FormField label='Dollar kursi' horizontal={false} className='mb-0'>
							<PriceInput value={formatNumber(item.exchange_rate)} disabled />
						</FormField>
					</div>
				</div>

				<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5 shadow-sm'>
					{rows.map((row, index) => (
						<VozvratProductRow
							key={row.key}
							value={row}
							onChange={(next) => updateRow(index, next as EditableVozvratRow)}
							error={rowErrors[index]}
							showAdd={index === rows.length - 1}
							onAdd={addRow}
							showRemove
							onRemove={() => removeRow(index)}
							clientId={item.client}
							onResolve={handleResolve}
							fallback={fallbackByKey[row.key]}
						/>
					))}
					{rows.length === 0 && (
						<Button type='button' variant='success' size='sm' onClick={addRow}>
							Mahsulot qo'shish
						</Button>
					)}
					{rows.length > 0 && (
						<div className='mt-4 flex justify-end border-t border-ca-border pt-3'>
							<p className='text-sm text-ca-text'>
								Mahsulotlar summasi:{' '}
								<span className='text-base font-semibold text-ca-heading'>
									{formatNumber(rowsTotal, 2)} $
								</span>
							</p>
						</div>
					)}
				</div>

				<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5 shadow-sm'>
					<div className='mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4'>
						<FormField label='Qaytgan mahsulot summasi ($)' horizontal={false} className='mb-0'>
							<PriceInput value={plainNumber(item.product_summ_dollar)} disabled />
						</FormField>
						<FormField label='Mijozga qaytarilgan summa ($)' horizontal={false} className='mb-0'>
							<PriceInput value={plainNumber(item.all_summ_dollar)} disabled />
						</FormField>
						<FormField label='Jami chegirma ($)' horizontal={false} className='mb-0'>
							<PriceInput value={plainNumber(item.discount_amount)} disabled />
						</FormField>
						<FormField label='Summa dollarda ($)' horizontal={false} className='mb-0'>
							<Controller
								name='sum_dollar'
								control={control}
								render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
							/>
						</FormField>
					</div>

					<div className='mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4'>
						<FormField label="Summa so'mda" horizontal={false} className='mb-0'>
							<Controller
								name='sum_som'
								control={control}
								render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
							/>
						</FormField>
						<FormField label='Summa kartada' horizontal={false} className='mb-0'>
							<Controller
								name='sum_cart'
								control={control}
								render={({ field }) => <PriceInput value={field.value} onChange={field.onChange} placeholder='0' />}
							/>
						</FormField>
						{paidByCard && (
							<FormField
								label='Qaysi kartadan'
								error={errors.payment_card?.message}
								required
								horizontal={false}
								className='mb-0'
							>
								<Controller
									name='payment_card'
									control={control}
									render={({ field }) => (
										<PaymentCardSelect
											value={field.value}
											onChange={field.onChange}
											savedCardId={item.payment_card}
											savedCardDetail={item.payment_card_detail}
										/>
									)}
								/>
							</FormField>
						)}
						<FormField label='Izoh' error={errors.comment?.message} required horizontal={false} className='mb-0'>
							<Input {...register('comment')} />
						</FormField>
					</div>

					<div className='mb-4 flex items-center gap-6'>
						<Controller
							name='confirmation'
							control={control}
							render={({ field }) => (
								<Checkbox
									label='Tasdiqlash:'
									checked={field.value}
									onCheckedChange={field.onChange}
									// Only a Super Admin may confirm; once confirmed it can't be reverted, even by a Super Admin.
									disabled={!isSuperAdmin || Boolean(item?.confirmation)}
									inline
								/>
							)}
						/>
					</div>

					<Button type='submit' variant='info' className='w-full' loading={isSaving}>
						<FaSave className='mr-1.5' /> O'zgartirish
					</Button>
				</div>
			</form>

			{outdatedReceipt && (
				<ResendReceiptsModal
					open
					setOpen={(open) => !open && navigate(-1)}
					items={[outdatedReceipt]}
					question='Mijozga yangi chekni yuborasizmi?'
					withPreview
					onSent={() => notify({ title: 'Yangi chek yuborilmoqda' })}
				/>
			)}
		</>
	);
}
