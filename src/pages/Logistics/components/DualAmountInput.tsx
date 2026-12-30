import { FormField, PriceInput } from '@/components/ui';
import { type DualAmount, PRICE_DECIMALS, typeDollar, typeYuan } from '@/pages/Logistics/money';

interface AmountInputProps {
	currency: 'yuan' | 'dollar';
	amount: DualAmount;
	onChange: (amount: DualAmount) => void;
	/** Dollars per 1 yuan. */
	rate: number;
	label: string;
	className?: string;
	autoFocus?: boolean;
	decimals?: number;
}

/** One side of a linked ¥ / $ price: typing here fills in the other side. */
export function AmountInput({
	currency,
	amount,
	onChange,
	rate,
	label,
	className,
	autoFocus,
	decimals = PRICE_DECIMALS,
}: AmountInputProps) {
	return (
		<PriceInput
			aria-label={label}
			className={className}
			autoFocus={autoFocus}
			placeholder='0'
			decimals={decimals}
			value={amount[currency]}
			onChange={(value) => onChange(currency === 'yuan' ? typeYuan(value, rate) : typeDollar(value, rate))}
		/>
	);
}

/** The ¥ and $ inputs of one price, side by side with their labels. */
export function DualAmountField({
	label,
	required,
	...input
}: Omit<AmountInputProps, 'currency' | 'className'> & { required?: boolean }) {
	return (
		<div className='grid grid-cols-2 gap-2'>
			<FormField label={`${label}, ¥`} horizontal={false} className='mb-0' required={required}>
				<AmountInput {...input} currency='yuan' label={`${label}, yuan`} />
			</FormField>
			<FormField label='Dollarda, $' horizontal={false} className='mb-0'>
				<AmountInput {...input} autoFocus={false} currency='dollar' label={`${label}, dollar`} />
			</FormField>
		</div>
	);
}
