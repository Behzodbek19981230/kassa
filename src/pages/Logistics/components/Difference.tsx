import { cn } from '@/lib/utils';
import { formatCount } from '@/pages/Logistics/money';

/** Counted minus sent: "−5" in red, "+3" in blue, "0"; nothing before counting. */
export function Difference({ value }: { value: number | null | undefined }) {
	if (value === null || value === undefined) return null;
	if (value === 0) return <>0</>;
	return (
		<span className={cn(value < 0 ? 'text-ca-red' : 'text-ca-theme')}>
			{value < 0 ? '−' : '+'}
			{formatCount(Math.abs(value))}
		</span>
	);
}
