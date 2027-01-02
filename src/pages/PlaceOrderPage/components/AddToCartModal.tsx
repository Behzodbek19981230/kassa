import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FaCartPlus } from 'react-icons/fa';
import { z } from 'zod';
import {
	Button,
	FormField,
	InputGroup,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	useNotification,
} from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useCreateOrderCartMutation } from '@/services/order-cart/order-cart.queries';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { useSkladProductListQuery } from '@/services/sklad-product/sklad-product.queries';
import type { WarehouseAllListItem } from '@/services/warehouse/warehouse.types';

export interface ProductVariant {
	brandName: string;
	categoryName: string;
	size: string;
	typeName: string | null;
	rows: WarehouseAllListItem[];
}

// The last chosen "Joy" (type_sklad id), reused as the default the next time the modal opens.
const LAST_JOY_KEY = 'add-to-cart:last-joy';

function readLastJoy() {
	try {
		return localStorage.getItem(LAST_JOY_KEY);
	} catch {
		return null;
	}
}

function saveLastJoy(value: string) {
	try {
		localStorage.setItem(LAST_JOY_KEY, value);
	} catch {
		// Storage may be unavailable (private mode / quota); the default then falls back to the first sklad.
	}
}

interface AddToCartModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	variant: ProductVariant;
	/** null: no client chosen yet, so nothing can be added. */
	clientId: number | null;
	/** Shown above the form instead of the product summary (the catalog's size and type picker). */
	header?: ReactNode;
}

export default function AddToCartModal({ open, setOpen, variant, clientId, header }: AddToCartModalProps) {
	// The sklad dropdown is portaled out of the dialog, so picking an item can reach the dialog as an
	// "outside" interaction and close it. Ignore close requests while the dropdown is open or was just used.
	const joyInteractionRef = useRef({ open: false, at: 0 });
	function handleJoyOpenChange(isOpen: boolean) {
		joyInteractionRef.current = { open: isOpen, at: Date.now() };
	}
	function handleModalOpenChange(next: boolean) {
		const { open: joyOpen, at } = joyInteractionRef.current;
		if (!next && (joyOpen || Date.now() - at < 500)) return;
		setOpen(next);
	}

	return (
		<Modal open={open} onOpenChange={handleModalOpenChange}>
			<ModalContent className={header ? 'max-w-[620px]' : 'max-w-[500px]'}>
				<ModalHeader>
					<ModalTitle>Mijoz buyurtmasiga qo'shish</ModalTitle>
				</ModalHeader>
				{header && <ModalBody className='pb-0'>{header}</ModalBody>}
				{/* Another variant has its own stock and prices, so it starts with a fresh form. */}
				<AddToCartForm
					key={variant.rows[0] ? catalogCardId(variant.rows[0]) : undefined}
					variant={variant}
					clientId={clientId}
					hasHeader={Boolean(header)}
					onClose={() => setOpen(false)}
					onJoyOpenChange={handleJoyOpenChange}
				/>
			</ModalContent>
		</Modal>
	);
}

interface AddToCartFormProps {
	variant: ProductVariant;
	clientId: number | null;
	hasHeader: boolean;
	onClose: () => void;
	onJoyOpenChange: (open: boolean) => void;
}

function AddToCartForm({ variant, clientId, hasHeader, onClose, onJoyOpenChange }: AddToCartFormProps) {
	const { notify } = useNotification();
	const { canSellBelowWorkerPrice } = usePermissions();
	const [formError, setFormError] = useState('');

	// Today's rate set for the company, the same one the header shows.
	const { exchangeRate } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);

	// Every sklad that holds this product, with its own count and worker price.
	const { data: stocksData, isLoading: isStocksLoading } = useSkladProductListQuery({
		warehouse: variant.rows[0] ? catalogCardId(variant.rows[0]) : undefined,
		limit: 100,
	});
	const locationOptions = useMemo(
		() =>
			(stocksData?.results ?? []).map((stock) => ({
				value: String(stock.type_sklad),
				label: stock.type_sklad_detail?.name ?? `#${stock.type_sklad}`,
				stock,
			})),
		[stocksData],
	);

	const stockByLocation = useMemo(
		() => new Map(locationOptions.map((option) => [option.value, option.stock.count])),
		[locationOptions],
	);

	const workerPriceByLocation = useMemo(
		() => new Map(locationOptions.map((option) => [option.value, Number(option.stock.worker_price) || 0])),
		[locationOptions],
	);

	const addToCartSchema = useMemo(
		() =>
			z
				.object({
					joy: z.string().min(1, 'Joyni tanlang'),
					count: z
						.string()
						.min(1, 'Sonini kiriting')
						.refine((v) => Number(v) > 0, "Soni 0 dan katta bo'lishi kerak"),
					priceSom: z.string().optional(),
					priceDollar: z.string().optional(),
				})
				.superRefine((values, ctx) => {
					const available = stockByLocation.get(values.joy);
					if (available !== undefined && Number(values.count) > available) {
						ctx.addIssue({
							code: z.ZodIssueCode.custom,
							path: ['count'],
							message: `Omborda faqat ${formatNumber(available)} ta mavjud`,
						});
					}
					if (!values.priceDollar || Number(values.priceDollar) <= 0) {
						ctx.addIssue({
							code: z.ZodIssueCode.custom,
							path: ['priceDollar'],
							message: 'Narxni kiriting',
						});
						return;
					}
					// The limit is the chosen sklad's worker price; only a user with the permission may go below it.
					const minDollar = workerPriceByLocation.get(values.joy) ?? 0;
					if (canSellBelowWorkerPrice || minDollar <= 0) return;
					if (Number(values.priceDollar) < minDollar) {
						ctx.addIssue({
							code: z.ZodIssueCode.custom,
							path: ['priceDollar'],
							message: `Narx ${formatNumber(minDollar, 2)} $ dan kam bo'lmasligi kerak`,
						});
					}
					// Checked separately: the dollar price derived from a som price is rounded to cents,
					// so a som price slightly under the minimum can still round up to it.
					const minSom = rate > 0 ? Math.round(minDollar * rate) : 0;
					if (minSom > 0 && values.priceSom && Number(values.priceSom) < minSom) {
						ctx.addIssue({
							code: z.ZodIssueCode.custom,
							path: ['priceSom'],
							message: `Narx ${formatNumber(minSom)} so'm dan kam bo'lmasligi kerak`,
						});
					}
				}),
		[stockByLocation, workerPriceByLocation, canSellBelowWorkerPrice, rate],
	);

	type AddToCartFormValues = z.infer<typeof addToCartSchema>;

	const {
		control,
		handleSubmit,
		watch,
		setValue,
		getValues,
		formState: { errors },
	} = useForm<AddToCartFormValues>({
		resolver: zodResolver(addToCartSchema),
		defaultValues: {
			joy: '',
			count: '',
			priceSom: '',
			priceDollar: '',
		},
	});

	const joyValue = watch('joy');
	const countValue = watch('count');
	const priceDollarValue = watch('priceDollar');
	const availableStock = stockByLocation.get(joyValue);
	const lineTotal = (Number(countValue) || 0) * (Number(priceDollarValue) || 0);

	// The price starts at the worker_price of the product's stock in the chosen sklad. It follows the
	// chosen location until the user types a price of their own.
	const priceEditedRef = useRef(false);
	const selectedOption = locationOptions.find((option) => option.value === joyValue);
	const workerPrice = selectedOption?.stock.worker_price;

	// Preselect the last chosen sklad (if this product is stocked there), otherwise the first one.
	useEffect(() => {
		if (getValues('joy') || !locationOptions[0]) return;
		const lastJoy = readLastJoy();
		const preferred = locationOptions.find((option) => option.value === lastJoy) ?? locationOptions[0];
		setValue('joy', preferred.value);
	}, [locationOptions, getValues, setValue]);

	useEffect(() => {
		if (priceEditedRef.current || workerPrice == null) return;
		const dollar = Number(workerPrice) > 0 ? String(Number(Number(workerPrice).toFixed(2))) : '';
		setValue('priceDollar', dollar);
		setValue('priceSom', rate > 0 && dollar ? (Number(dollar) * rate).toFixed(0) : '');
	}, [workerPrice, rate, setValue]);

	function handlePriceSomChange(value: string) {
		priceEditedRef.current = true;
		setValue('priceSom', value, { shouldValidate: true });
		setValue('priceDollar', rate > 0 && value ? (Number(value) / rate).toFixed(2) : '', {
			shouldValidate: true,
		});
	}

	function handlePriceDollarChange(value: string) {
		priceEditedRef.current = true;
		setValue('priceDollar', value, { shouldValidate: true });
		setValue('priceSom', rate > 0 && value ? (Number(value) * rate).toFixed(0) : '', { shouldValidate: true });
	}

	// The rate loads after the modal opens, so the som price is filled in once it is known.
	useEffect(() => {
		const dollar = getValues('priceDollar');
		if (rate > 0 && dollar) setValue('priceSom', (Number(dollar) * rate).toFixed(0));
	}, [rate, getValues, setValue]);

	const createMutation = useCreateOrderCartMutation();

	const onSubmit = handleSubmit(async (values) => {
		setFormError('');
		if (clientId === null) return;
		const location = locationOptions.find((option) => option.value === values.joy);
		if (!location) {
			setFormError('Joy topilmadi');
			return;
		}

		try {
			await createMutation.mutateAsync({
				client: clientId,
				warehouse: catalogCardId(variant.rows[0]),
				sklad_product: location.stock.id,
				count: Number(values.count),
				price: Number(values.priceDollar).toFixed(2),
			});
			notify({ title: "Mahsulot buyurtmaga qo'shildi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Qo'shishda xatolik yuz berdi"));
		}
	});

	return (
		<form onSubmit={onSubmit} noValidate>
			<ModalBody className={cn(hasHeader && 'grid grid-cols-2 gap-x-3')}>
				{formError && (
					<div className='col-span-2 mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
						{formError}
					</div>
				)}

				{!hasHeader && (
					<div className='mb-4 flex flex-col gap-2 rounded-[3px] bg-ca-silver p-3 text-xs'>
						<div className='flex items-center justify-between'>
							<span className='font-semibold text-ca-heading'>Dollar kursi:</span>
							<span className='font-bold text-ca-heading'>{formatNumber(rate)}</span>
						</div>
						<div className='flex items-center justify-between'>
							<span className='font-semibold text-ca-heading'>Model:</span>
							<span className='truncate font-bold text-ca-red'>{variant.brandName}</span>
						</div>
						<div className='flex items-center justify-between'>
							<span className='font-semibold text-ca-heading'>Nomi:</span>
							<span className='truncate font-bold text-ca-red'>{variant.categoryName}</span>
						</div>
						<div className='flex items-center justify-between'>
							<span className='font-semibold text-ca-heading'>O'lchami:</span>
							<span className='font-bold text-ca-red'>{formatNumber(variant.size)}</span>
						</div>
						<div className='flex items-center justify-between'>
							<span className='font-semibold text-ca-heading'>Tip:</span>
							<span className='font-bold text-ca-red'>{variant.typeName ?? '-'}</span>
						</div>
					</div>
				)}

				<FormField label='Joy' error={errors.joy?.message} required horizontal={false} className='mb-3'>
					<Controller
						name='joy'
						control={control}
						render={({ field }) => (
							<Select
									onOpenChange={onJoyOpenChange}
									disabled={isStocksLoading}
								value={field.value}
								onValueChange={(value) => {
									field.onChange(value);
									saveLastJoy(value);
								}}
							>
								<SelectTrigger>
									<SelectValue placeholder='Tanlang...' />
								</SelectTrigger>
								<SelectContent>
									{locationOptions.map((option) => (
										<SelectItem key={option.value} value={option.value}>
											{option.label}
											<span className='ml-2 text-ca-text'>
												({formatNumber(option.stock.count)} ta)
											</span>
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
					/>
					{availableStock !== undefined && (
						<p className='mt-1 text-[11px] text-ca-text'>
							Omborda mavjud:{' '}
							<span className='font-semibold text-ca-heading'>
								{formatNumber(availableStock)} ta
							</span>
						</p>
					)}
				</FormField>

				<FormField label='Soni' error={errors.count?.message} required horizontal={false} className='mb-3'>
					<Controller
						name='count'
						control={control}
						render={({ field }) => (
							<InputGroup append={variant.typeName ?? undefined}>
								<PriceInput decimals={0}
									max={availableStock}
									value={field.value}
									onChange={(v) => field.onChange(v)}
									onBlur={field.onBlur}
								/>
							</InputGroup>
						)}
					/>
				</FormField>

				<FormField
					label='Narxi ($)'
					error={errors.priceDollar?.message}
					required
					horizontal={false}
					className='mb-3'
				>
					<Controller
						name='priceDollar'
						control={control}
						render={({ field }) => (
							<InputGroup prepend='$'>
								<PriceInput
									value={field.value}
									onChange={handlePriceDollarChange}
									onBlur={field.onBlur}
								/>
							</InputGroup>
						)}
					/>
				</FormField>

				<FormField label="Narxi so'm" error={errors.priceSom?.message} horizontal={false} className='mb-3'>
					<Controller
						name='priceSom'
						control={control}
						render={({ field }) => (
							<PriceInput value={field.value} onChange={handlePriceSomChange} onBlur={field.onBlur} />
						)}
					/>
				</FormField>

				{lineTotal > 0 && (
					<div className='col-span-2 flex items-center justify-between rounded-[3px] border border-ca-border bg-[#f8fafc] px-3 py-2 text-xs'>
						<span className='text-ca-text'>Umumiy narxi</span>
						<span className='text-sm font-bold text-ca-green'>{formatNumber(lineTotal, 2)} $</span>
					</div>
				)}
			</ModalBody>
			<ModalFooter>
				<Button type='button' variant='white' onClick={onClose}>
					Bekor qilish
				</Button>
				<Button type='submit' variant='danger' disabled={clientId === null} loading={createMutation.isPending}>
					<FaCartPlus className='mr-1.5' /> Buyurtmaga qo'shish
				</Button>
			</ModalFooter>
		</form>
	);
}
