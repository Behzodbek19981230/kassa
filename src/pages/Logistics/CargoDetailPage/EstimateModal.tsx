import { useState } from 'react';
import {
	Button,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	PriceInput,
} from '@/components/ui';
import { downloadBlob } from '@/lib/blob';
import { formatDate } from '@/lib/date';
import { getApiErrorMessageAsync } from '@/lib/errors';
import { FormError } from '@/pages/Logistics/components/shared';
import { toDollarPerYuan } from '@/pages/Logistics/money';
import { logisticsService } from '@/services/logistics/logistics.service';
import type { CargoDetail } from '@/services/logistics/logistics.types';

const EXPENSES = [
	{ key: 'transport', label: 'Transport xarajati' },
	{ key: 'customs', label: 'Rastamojka xarajati' },
] as const;

const CURRENCIES = [
	{ currency: 'yuan', label: 'Yuan, ¥' },
	{ currency: 'dollar', label: 'Dollar, $' },
] as const;

type ExpenseKey = (typeof EXPENSES)[number]['key'];
type Currency = (typeof CURRENCIES)[number]['currency'];

/** What the user typed last, and in which currency; only that one goes to the backend. */
interface Typed {
	currency: Currency;
	value: string;
}

const EMPTY: Typed = { currency: 'yuan', value: '' };

/** "12." -> "12", ".5" -> "0.5", "." -> "". */
const toNumberText = (value: string) => value.replace(/\.$/, '').replace(/^\./, '0.');

/** The text of one input: what was typed, or its counterpart at the cargo's rate. `rate`: dollars per 1 yuan. */
function shownValue({ currency, value }: Typed, shown: Currency, rate: number) {
	if (currency === shown) return value;
	const typed = toNumberText(value);
	if (!typed || !rate) return '';
	return (shown === 'dollar' ? Number(typed) * rate : Number(typed) / rate).toFixed(2);
}

/** "Umumiy hisob PDF": transport and customs are printed on the file only, nothing is saved. */
export default function EstimateModal({ cargo, onClose }: { cargo: CargoDetail; onClose: () => void }) {
	const [amounts, setAmounts] = useState<Record<ExpenseKey, Typed>>({ transport: EMPTY, customs: EMPTY });
	const [loading, setLoading] = useState(false);
	const [formError, setFormError] = useState('');
	const rate = toDollarPerYuan(cargo.rate);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (loading) return;
		const params: Record<string, string> = {};
		for (const { key } of EXPENSES) {
			const value = toNumberText(amounts[key].value);
			if (value) params[`${key}_${amounts[key].currency}`] = value;
		}
		setLoading(true);
		setFormError('');
		try {
			const blob = await logisticsService.cargoEstimatePdf(cargo.id, params);
			downloadBlob(blob, `umumiy-hisob-${cargo.number}.pdf`);
			onClose();
		} catch (err) {
			setFormError(await getApiErrorMessageAsync(err, 'PDF yuklanmadi'));
			setLoading(false);
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && !loading && onClose()}>
			<ModalContent className='max-w-[640px]'>
				<ModalHeader>
					<ModalTitle className='flex flex-1 flex-wrap items-baseline justify-between gap-2 pr-6'>
						<span>Yuk {cargo.number}</span>
						<span className='text-xs font-semibold tabular-nums'>
							{formatDate(cargo.date)}
							{rate ? ` (1 ¥ = ${rate.toFixed(4)} $)` : ''}
						</span>
					</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody className='space-y-3'>
						<FormError message={formError} />
						{EXPENSES.map(({ key, label }) => (
							<div key={key} className='grid grid-cols-2 items-end gap-3 sm:grid-cols-[150px_1fr_1fr]'>
								<b className='col-span-2 text-ca-heading sm:col-span-1 sm:pb-2'>{label}</b>
								{CURRENCIES.map(({ currency, label: currencyLabel }) => (
									<FormField key={currency} label={currencyLabel} horizontal={false} className='mb-0'>
										<PriceInput
											aria-label={`${label}, ${currencyLabel}`}
											className='text-right'
											value={shownValue(amounts[key], currency, rate)}
											onChange={(value) => setAmounts((prev) => ({ ...prev, [key]: { currency, value } }))}
										/>
									</FormField>
								))}
							</div>
						))}
					</ModalBody>
					<ModalFooter className='justify-between'>
						<Button type='button' variant='white' disabled={loading} onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={loading} disabled={loading}>
							PDF'ga chiqarish
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
