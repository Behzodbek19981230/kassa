import { useMemo, useState } from 'react';
import {
	Button,
	Combobox,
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
import { todayTashkent } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { generateId } from '@/lib/utils';
import { DualAmountField } from '@/pages/Logistics/components/DualAmountInput';
import { FormError } from '@/pages/Logistics/components/shared';
import {
	amountNumber,
	amountPayload,
	type DualAmount,
	formatDollar,
	formatYuan,
	toDollarPerYuan,
	typeDollar,
	typeYuan,
} from '@/pages/Logistics/money';
import { DEBT_GROUP_LABELS, NO_KASSA_LABEL, PAYMENT_KASSA_OPTIONS } from '@/pages/Logistics/options';
import {
	useAllLogisticsAccountsQuery,
	useCreateLogisticsPaymentMutation,
	usePaymentRateQuery,
} from '@/services/logistics/logistics.queries';
import type { DebtPartyGroup, LogisticsDebtAccount, PaymentKassaType } from '@/services/logistics/logistics.types';

const RATE_DECIMALS = 8;
const NO_KASSA = 'none';
const KASSA_OPTIONS = [{ value: NO_KASSA, label: NO_KASSA_LABEL }, ...PAYMENT_KASSA_OPTIONS];

/** What the user typed, in the currency they typed it; the other currency follows the rate. */
type Typed = Pick<DualAmount, 'source' | 'value'>;

/** Starts with the whole debt, as in the design. */
const wholeDebt = (account?: LogisticsDebtAccount): Typed => ({
	source: 'yuan',
	value: account ? String(Number(account.balance_sum.yuan)) : '',
});

interface PaymentModalProps {
	/** Whose debts can be picked: factories or logistics companies. */
	group: DebtPartyGroup;
	/** Preselected account. */
	account?: LogisticsDebtAccount;
	onClose: () => void;
}

export default function PaymentModal({ group, account: initialAccount, onClose }: PaymentModalProps) {
	const { notify } = useNotification();
	const mutation = useCreateLogisticsPaymentMutation();
	const [requestKey] = useState(generateId);
	const [account, setAccount] = useState(initialAccount);
	const [typed, setTyped] = useState<Typed>(() => wholeDebt(initialAccount));
	const [date, setDate] = useState(todayTashkent);
	/** Rate typed over the one of the day; null: not touched. */
	const [typedRate, setTypedRate] = useState<string | null>(null);
	const [kassa, setKassa] = useState(NO_KASSA);
	const [note, setNote] = useState('');
	const [formError, setFormError] = useState('');

	const accountsQuery = useAllLogisticsAccountsQuery({ type: group, balance: 'debt' });
	const accounts = accountsQuery.data?.results;
	const accountOptions = useMemo(
		() => (accounts ?? []).map((item) => ({ value: String(item.id), label: item.party_name })),
		[accounts],
	);

	const rateQuery = usePaymentRateQuery(date);
	const dayRate = toDollarPerYuan(rateQuery.data?.rate);
	const rateText = typedRate ?? (dayRate ? String(Number(dayRate.toFixed(RATE_DECIMALS))) : '');
	const rate = Number(rateText) || 0;
	const amount = typed.source === 'yuan' ? typeYuan(typed.value, rate) : typeDollar(typed.value, rate);

	const debt = Number(account?.balance_sum.yuan ?? 0);
	const paid = typed.source === 'yuan' ? amountNumber(amount) : rate ? amountNumber(amount) / rate : 0;
	const paidDollars = typed.source === 'yuan' ? amountNumber(amount) * rate : amountNumber(amount);
	const rest = debt - paid;
	// Paying in dollars, a debt closes to the nearest cent; the backend evens out the rest.
	const tolerance = typed.source === 'dollar' && rate ? 0.01 / rate : 0.005;
	const isTooMuch = rest < -tolerance;
	const shownRest = Math.abs(rest) <= tolerance ? 0 : rest;
	const inBoth = (yuan: number, dollar: number) => `${formatYuan(yuan)} = ${formatDollar(dollar)}`;

	function validate(): string {
		if (!account) return 'Kimga ekanini tanlang';
		if (!date) return 'Sanani tanlang';
		if (amountNumber(amount) <= 0) return 'Summani kiriting';
		if (rate <= 0) return rateQuery.isFetching ? 'Kurs yuklanmoqda, biroz kuting' : 'Kursni kiriting';
		if (isTooMuch) return "Summa qarzdan ko'p";
		return '';
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const error = validate();
		setFormError(error);
		if (error || !account) return;
		try {
			await mutation.mutateAsync({
				account: account.id,
				date,
				...amountPayload('amount', amount),
				rate: rateText,
				kassa_type: kassa === NO_KASSA ? null : (Number(kassa) as PaymentKassaType),
				note: note.trim(),
				request_key: requestKey,
			});
			notify({ title: "To'lov saqlandi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "To'lovda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Qarz to'lash</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid gap-3 sm:grid-cols-2'>
							<FormField label={DEBT_GROUP_LABELS[group]} required horizontal={false} className='mb-0'>
								<Combobox
									value={account ? String(account.id) : ''}
									selectedLabel={account?.party_name}
									onChange={(id) => {
										const next = accounts?.find((item) => String(item.id) === id);
										setAccount(next);
										setTyped(wholeDebt(next));
										setFormError('');
									}}
									options={accountOptions}
									emptyText={
										accountsQuery.isLoading
											? 'Yuklanmoqda...'
											: accountsQuery.isError
												? getApiErrorMessage(accountsQuery.error, "Ro'yxatni yuklab bo'lmadi")
												: "Qarz yo'q"
									}
								/>
							</FormField>
							<FormField label='Sana' required horizontal={false} className='mb-0'>
								<DatePicker
									value={date}
									onChange={(value) => {
										setDate(value);
										setTypedRate(null);
									}}
								/>
							</FormField>
							<FormField label='Qoldiq qarz' htmlFor='payment-debt' horizontal={false} className='mb-0'>
								<Input
									id='payment-debt'
									readOnly
									value={account ? inBoth(debt, rate ? debt * rate : Number(account.balance_sum.dollar)) : ''}
								/>
							</FormField>
							<FormField label="To'lovdan keyin qoladi" htmlFor='payment-rest' horizontal={false} className='mb-0'>
								<Input
									id='payment-rest'
									readOnly
									value={account ? (isTooMuch ? "Summa qarzdan ko'p" : inBoth(shownRest, shownRest * rate)) : ''}
								/>
							</FormField>
							<div className='sm:col-span-2'>
								<DualAmountField
									label='Summa'
									required
									amount={amount}
									onChange={({ source, value }) => {
										setTyped({ source, value });
										setFormError('');
									}}
									rate={rate}
								/>
							</div>
							<FormField
								label='Kurs: 1 ¥ = $'
								required
								htmlFor='payment-rate'
								error={
									rateQuery.isError && !rateText
										? getApiErrorMessage(rateQuery.error, "Kursni yuklab bo'lmadi, qo'lda kiriting")
										: undefined
								}
								horizontal={false}
								className='mb-0 sm:col-span-2'
							>
								<PriceInput
									id='payment-rate'
									decimals={RATE_DECIMALS}
									value={rateText}
									onChange={setTypedRate}
									placeholder={rateQuery.isFetching ? 'Yuklanmoqda...' : undefined}
								/>
							</FormField>
							<FormField label='Pul qayerdan' required horizontal={false} className='mb-0'>
								<Combobox value={kassa} onChange={(value) => setKassa(value || NO_KASSA)} options={KASSA_OPTIONS} />
							</FormField>
							<FormField label='Izoh' htmlFor='payment-note' horizontal={false} className='mb-0'>
								<Input id='payment-note' value={note} onChange={(e) => setNote(e.target.value)} />
							</FormField>
						</div>
						{kassa !== NO_KASSA && (
							<p className='mt-3'>
								{paidDollars > 0 && <b>{formatDollar(paidDollars)} </b>}
								kassadagi naqd dollardan chiqadi. Uni Xarajatlarga qayta yozmang.
							</p>
						)}
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={onClose}>
							Yopish
						</Button>
						<Button type='submit' variant='success' loading={mutation.isPending}>
							To'lash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
