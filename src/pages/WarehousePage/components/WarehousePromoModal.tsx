import { isAxiosError } from 'axios';
import { useState } from 'react';
import { FaCheck, FaExclamationTriangle, FaInfoCircle, FaTag } from 'react-icons/fa';
import PromoBadge from '@/components/PromoBadge';
import {
	Button,
	Checkbox,
	DatePicker,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Textarea,
	useNotification,
} from '@/components/ui';
import { todayTashkent } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { useUpdateWarehousePromoMutation, useWarehouseListQuery } from '@/services/warehouse/warehouse.queries';
import { warehouseService } from '@/services/warehouse/warehouse.service';
import { PROMO_NOTE_MAX_LENGTH, PROMO_STATUS_OPTIONS, promoState, promoStatusLabel } from '@/services/warehouse/warehouse-promo';
import type { Warehouse, WarehousePromoConflict, WarehousePromoStatus } from '@/services/warehouse/warehouse.types';

type FieldErrors = Partial<Record<'promo_from' | 'promo_until' | 'promo_note', string>>;

const FIELDS = ['promo_from', 'promo_until', 'promo_note'] as const;

const sizeLabel = (size: string | number, typeName?: string | null) => `${formatNumber(size)} / ${typeName || '-'}`;

interface WarehousePromoModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: Warehouse;
}

/** Sets a product's catalog status. A conflict can switch the modal to the row that holds the other status and back. */
export default function WarehousePromoModal({ open, setOpen, item }: WarehousePromoModalProps) {
	const [current, setCurrent] = useState(item);

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[620px]' aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle className='flex items-center gap-2.5 text-base font-bold'>
						<span className='inline-flex h-7 w-7 items-center justify-center rounded-[3px] bg-linear-to-br from-[#f59e0b] to-[#ea580c] text-xs text-white'>
							<FaTag aria-hidden />
						</span>
						Katalog statusini o'zgartirish
					</ModalTitle>
				</ModalHeader>
				<PromoForm
					key={current.id}
					item={current}
					onOpenRow={setCurrent}
					onCancel={() => setOpen(false)}
					// After clearing the conflicting row, go back to the row the user came for.
					onSaved={() => (current.id === item.id ? setOpen(false) : setCurrent(item))}
				/>
			</ModalContent>
		</Modal>
	);
}

interface PromoFormProps {
	item: Warehouse;
	onOpenRow: (row: Warehouse) => void;
	onCancel: () => void;
	onSaved: () => void;
}

function PromoForm({ item, onOpenRow, onCancel, onSaved }: PromoFormProps) {
	const { notify } = useNotification();
	const savedStatus = item.promo_status ?? 'regular';
	const [status, setStatus] = useState<WarehousePromoStatus>(savedStatus);
	const [from, setFrom] = useState(item.promo_from ?? (savedStatus === 'regular' ? todayTashkent() : ''));
	const [until, setUntil] = useState(item.promo_until ?? '');
	const [unlimited, setUnlimited] = useState(!item.promo_until);
	const [note, setNote] = useState(item.promo_note ?? '');
	const [errors, setErrors] = useState<FieldErrors>({});
	const [formError, setFormError] = useState('');
	const [conflict, setConflict] = useState<WarehousePromoConflict | null>(null);
	const [openingRow, setOpeningRow] = useState(false);

	const mutation = useUpdateWarehousePromoMutation();
	const isRegular = status === 'regular';

	const brandName = item.brand_detail?.name ?? `#${item.brand}`;
	const categoryName = item.product_category_detail?.name ?? `#${item.product_category}`;
	const productName = `${brandName} · ${categoryName}`;

	// Only one size / type of a product may hold a status, so the others are shown up front. An expired one doesn't block.
	const { data: siblingData } = useWarehouseListQuery({
		brand: item.brand,
		product_category: item.product_category,
		limit: 100,
	});
	const otherPromos = siblingData?.results.filter(
		(row) => row.id !== item.id && ['active', 'scheduled'].includes(promoState(row)),
	);

	function clearErrors() {
		setErrors({});
		setFormError('');
		setConflict(null);
	}

	function validate(): FieldErrors {
		if (isRegular || unlimited) return {};
		if (!until) return { promo_until: 'Tugash sanasini tanlang yoki «Muddatsiz»ni belgilang.' };
		if (from && until < from) return { promo_until: "Tugash sanasi boshlanishdan oldin bo'lishi mumkin emas." };
		if (until < todayTashkent()) return { promo_until: "Tugash sanasi o'tib ketgan." };
		return {};
	}

	async function handleSave() {
		clearErrors();
		const invalid = validate();
		if (Object.keys(invalid).length > 0) {
			setErrors(invalid);
			return;
		}
		try {
			await mutation.mutateAsync({
				id: item.id,
				payload: isRegular
					? { promo_status: 'regular' }
					: {
							promo_status: status,
							promo_note: note.trim(),
							promo_from: from || null,
							promo_until: unlimited ? null : until,
						},
			});
			notify({ title: 'Katalog statusi saqlandi' });
			onSaved();
		} catch (err) {
			const body = isAxiosError(err) && err.response?.status === 400 ? err.response.data : undefined;
			if (body?.conflict) {
				setConflict(body.conflict);
				return;
			}
			const fieldErrors: FieldErrors = {};
			for (const field of FIELDS) {
				const message = body?.[field];
				if (message) fieldErrors[field] = Array.isArray(message) ? String(message[0]) : String(message);
			}
			setErrors(fieldErrors);
			if (Object.keys(fieldErrors).length === 0) setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	async function handleOpenConflict(id: number) {
		setOpeningRow(true);
		try {
			onOpenRow(await warehouseService.get(id));
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Qatorni ochib bo'lmadi"));
			setOpeningRow(false);
		}
	}

	const conflictStatus = conflict && (conflict.promo_status_display || promoStatusLabel(conflict.promo_status));
	const conflictSize = conflict && sizeLabel(conflict.size, conflict.type_name);

	return (
		<>
			<ModalBody>
				<dl className='mb-4 grid grid-cols-2 gap-2.5 rounded-lg border border-ca-border bg-ca-silver px-3.5 py-3 sm:grid-cols-4'>
					{[
						['Model', brandName],
						['Nomi', categoryName],
						["O'lchami", formatNumber(item.size)],
						['Tip', item.type_detail?.name ?? '-'],
					].map(([label, value]) => (
						<div key={label} className='min-w-0'>
							<dt className='text-[11px]'>{label}</dt>
							<dd className='text-sm font-bold break-words text-ca-heading'>{value}</dd>
						</div>
					))}
				</dl>

				<fieldset className='mb-4'>
					<legend className='mb-2 font-bold text-ca-heading'>Status</legend>
					<div className='grid grid-cols-2 gap-2.5 sm:grid-cols-3'>
						{PROMO_STATUS_OPTIONS.map((option) => {
							const selected = option.value === status;
							return (
								<button
									key={option.value}
									type='button'
									aria-pressed={selected}
									onClick={() => {
										setStatus(option.value);
										clearErrors();
									}}
									className={cn(
										'relative flex cursor-pointer flex-col items-start gap-1.5 rounded-[10px] border-[1.5px] px-3 py-2.5 text-left',
										selected ? 'border-ca-theme bg-ca-theme/10' : 'border-ca-border bg-ca-silver hover:border-ca-theme',
									)}
								>
									<PromoBadge status={option.value} />
									<span className='text-[11.5px] leading-snug'>{option.description}</span>
									{selected && (
										<span className='absolute top-2.5 right-2.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-ca-theme text-[8px] text-white'>
											<FaCheck aria-hidden />
										</span>
									)}
								</button>
							);
						})}
					</div>
				</fieldset>

				<div className='grid grid-cols-1 items-start gap-x-2.5 gap-y-3 sm:grid-cols-[1fr_1fr_auto]'>
					<FormField label='Boshlanish sanasi' error={errors.promo_from} horizontal={false} className='mb-0'>
						<DatePicker value={from} onChange={setFrom} disabled={isRegular} />
					</FormField>
					<FormField label='Tugash sanasi' error={errors.promo_until} horizontal={false} className='mb-0'>
						<DatePicker value={unlimited ? '' : until} onChange={setUntil} disabled={isRegular || unlimited} />
					</FormField>
					<div className='sm:pt-7'>
						<Checkbox
							id='promo-unlimited'
							label='Muddatsiz'
							checked={unlimited}
							disabled={isRegular}
							onCheckedChange={(checked) => {
								setUnlimited(checked);
								setErrors({});
							}}
						/>
					</div>
				</div>
				<p className='mt-1.5 text-[11.5px]'>
					Katalogda faqat shu oraliqda ko'rinadi (Toshkent vaqti, ikkala kun ham kiradi). Muddat tugagach status avtomatik
					«Oddiy» bo'ladi.
				</p>

				<div className='mt-4 mb-1 flex justify-between'>
					<label htmlFor='promo-note' className='font-semibold text-ca-heading'>
						Izoh
					</label>
					<span className='text-[11px]'>
						{note.length} / {PROMO_NOTE_MAX_LENGTH}
					</span>
				</div>
				<Textarea
					id='promo-note'
					rows={3}
					maxLength={PROMO_NOTE_MAX_LENGTH}
					value={note}
					onChange={(e) => setNote(e.target.value)}
					disabled={isRegular}
				/>
				{errors.promo_note && <p className='text-[11px] text-ca-red'>{errors.promo_note}</p>}
				<p className='mt-1 text-[11.5px]'>Mijozga katalogda belgi bosilganda ko'rinadi. Oddiy statusda izoh o'chiriladi.</p>

				{otherPromos && (
					<div className='mt-3 flex flex-wrap items-center gap-2 text-ca-heading'>
						{otherPromos.length === 0 ? (
							`Shu mahsulotdagi (${productName}) boshqa o'lchamlarda status yo'q.`
						) : (
							<>
								Shu mahsulotdagi ({productName}) boshqa statuslar:
								{otherPromos.map((row) => (
									<span key={row.id} className='inline-flex items-center gap-2'>
										<PromoBadge status={row.promo_status ?? 'regular'} size='sm' />
										{sizeLabel(row.size, row.type_detail?.name)}
									</span>
								))}
							</>
						)}
					</div>
				)}

				{conflict && (
					<div
						role='alert'
						className='mt-3.5 flex gap-2.5 rounded-lg border border-ca-red/60 bg-ca-red/10 px-3 py-3 text-[13px] text-ca-heading'
					>
						<FaExclamationTriangle aria-hidden className='mt-0.5 shrink-0 text-base text-ca-red' />
						<div>
							<b>Bu mahsulotda «{conflictStatus}» statusi bor.</b>
							<p>
								{productName} ichida <b>{conflictSize}</b> qatoriga «{conflictStatus}» berilgan. Bitta Model + Nomi ichida
								faqat bittasiga status berish mumkin. <b>Avval {conflictStatus} ni o'chiring</b> (Oddiy qiling), keyin shu
								qatorga «{promoStatusLabel(status)}» bering.
							</p>
							<Button
								type='button'
								variant='danger'
								size='sm'
								className='mt-2 font-bold'
								loading={openingRow}
								onClick={() => handleOpenConflict(conflict.id)}
							>
								{conflictSize} qatorini ochish →
							</Button>
						</div>
					</div>
				)}
				{formError && (
					<div
						role='alert'
						className='mt-3.5 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'
					>
						{formError}
					</div>
				)}

				<div className='mt-4 flex gap-2.5 rounded-lg border border-ca-theme/35 bg-ca-theme/10 px-3 py-2.5 text-[12.5px] text-ca-heading'>
					<FaInfoCircle aria-hidden className='mt-0.5 shrink-0 text-base text-ca-theme' />
					<p>
						<b>Izoh:</b> bitta Model + Nomi ichidagi o'lcham va tiplardan faqat <b>bittasiga</b> Oddiydan boshqa status
						berish mumkin. Status berilgan tovar Telegram va web katalogda <b>birinchi</b> ko'rinadi, belgisi rasmning chap
						yuqori burchagida chiqadi. <b>Oddiy</b> statusda belgi chiqmaydi.
					</p>
				</div>
			</ModalBody>
			<ModalFooter>
				<Button type='button' variant='white' onClick={onCancel}>
					Bekor qilish
				</Button>
				<Button type='button' variant='primary' loading={mutation.isPending} onClick={handleSave}>
					Saqlash
				</Button>
			</ModalFooter>
		</>
	);
}
