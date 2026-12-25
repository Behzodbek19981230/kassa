import { PriceInput } from '@/components/ui';
import { cn } from '@/lib/utils';

interface QuantityInputProps {
	/** Accessible name, e.g. "Yuboriladi: Tilla 1212". */
	label: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	invalid?: boolean;
}

/** Whole-number input with − / + buttons. */
export default function QuantityInput({ label, value, onChange, disabled, invalid }: QuantityInputProps) {
	const step = (delta: number) => onChange(String(Math.max(1, Number(value) + delta)));
	const buttonClass =
		'w-9 shrink-0 bg-ca-muted text-base text-ca-heading hover:bg-ca-border disabled:cursor-not-allowed lg:w-7';

	return (
		<div
			className={cn(
				'inline-flex overflow-hidden rounded-[3px] border',
				invalid ? 'border-ca-red' : 'border-ca-field-border',
				disabled && 'opacity-50',
			)}
		>
			<button
				type='button'
				className={buttonClass}
				disabled={disabled}
				aria-label={`${label}: kamaytirish`}
				onClick={() => step(-1)}
			>
				−
			</button>
			<PriceInput
				decimals={0}
				maxIntegerDigits={9}
				value={value}
				onChange={(v) => onChange(v.replace('.', ''))}
				disabled={disabled}
				aria-label={label}
				aria-invalid={invalid || undefined}
				className='w-16 rounded-none lg:w-14 border-0 px-1 text-center font-semibold'
			/>
			<button
				type='button'
				className={buttonClass}
				disabled={disabled}
				aria-label={`${label}: ko'paytirish`}
				onClick={() => step(1)}
			>
				+
			</button>
		</div>
	);
}
