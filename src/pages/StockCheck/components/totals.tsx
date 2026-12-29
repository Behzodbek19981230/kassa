import type { ReactNode } from 'react';
import { Badge } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Difference } from '@/pages/Logistics/components/Difference';
import { Td, Th } from '@/pages/Logistics/components/shared';
import { type CHECK_STATUSES, formatSum, type MODEL_STATES } from '@/pages/StockCheck/options';
import type { StockCheckTotals } from '@/services/stock-check/stock-check.types';

/** Lost, extra and mistaken goods: the three kinds every difference falls into. */
const KINDS = [
	{ label: 'Kamomad', count: 'lost_count', sum: 'lost_sum' },
	{ label: 'Ortiqcha', count: 'extra_count', sum: 'extra_sum' },
	{ label: 'Platforma xatosi', count: 'error_count', sum: 'error_sum' },
] as const;

export const TOTALS_COLUMNS = KINDS.length * 2;

/** First header row: the kinds, each over its two columns. The page's own headers go around it with `rowSpan={2}`. */
export function TotalsHeads() {
	return KINDS.map(({ label }) => (
		<Th key={label} colSpan={2} className='border-l border-white/30 text-center'>
			{label}
		</Th>
	));
}

/** Second header row. */
export function TotalsSubHeads() {
	return KINDS.flatMap(({ label }) => [
		<Th key={`${label}-count`} num className='border-l border-white/30 py-1 font-normal'>
			Soni
		</Th>,
		<Th key={`${label}-sum`} num className='py-1 font-normal'>
			Summasi
		</Th>,
	]);
}

export function TotalsCells({ totals }: { totals: StockCheckTotals }) {
	return KINDS.flatMap(({ label, count, sum }) => [
		<Td key={`${label}-count`} num strong className='border-l'>
			<Difference value={totals[count]} />
		</Td>,
		<Td key={`${label}-sum`} num>
			{totals[count] ? formatSum(totals[sum]) : 0}
		</Td>,
	]);
}

/** The three kinds one under another, for the finishing dialog. */
export function TotalsRows({ totals }: { totals: StockCheckTotals }) {
	return KINDS.map(({ label, count, sum }) => (
		<tr key={label}>
			<Td>{label}</Td>
			<Td num strong>
				<Difference value={totals[count]} />
			</Td>
			<Td num>{totals[count] ? formatSum(totals[sum]) : 0}</Td>
		</tr>
	));
}

export const formatProgress = (done: number, all: number) => `${formatNumber(done)} / ${formatNumber(all)}`;

function Card({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className='min-w-0 rounded-[3px] border border-ca-border bg-ca-silver px-3.5 py-2.5'>
			<div className='text-xs text-ca-text'>{label}</div>
			{children}
		</div>
	);
}

export function TotalsCards({ totals }: { totals: StockCheckTotals }) {
	const percent = totals.total_items ? Math.min(100, (totals.counted_items / totals.total_items) * 100) : 0;
	return (
		<div className='mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4'>
			<Card label='Sanaldi'>
				<div className='text-xl font-semibold text-ca-heading tabular-nums'>
					{formatProgress(totals.counted_items, totals.total_items)}
				</div>
				<div className='mt-2 h-1 rounded bg-ca-border'>
					<div className='h-1 rounded bg-ca-theme transition-[width]' style={{ width: `${percent}%` }} />
				</div>
			</Card>
			{KINDS.map(({ label, count, sum }) => (
				<Card key={label} label={label}>
					<div className='text-xl font-semibold text-ca-heading tabular-nums'>
						<Difference value={totals[count]} /> ta
					</div>
					<div className='text-xs text-ca-text tabular-nums'>{formatSum(totals[sum])}</div>
				</Card>
			))}
		</div>
	);
}

export function CheckBadge({
	style,
	label,
	onHeader = false,
}: {
	style?: (typeof CHECK_STATUSES)['open'] | (typeof MODEL_STATES)['new'];
	label: string;
	onHeader?: boolean;
}) {
	return (
		<Badge
			variant={style?.variant}
			className={`px-2.5 py-1 text-xs whitespace-nowrap ${onHeader ? 'ring-1 ring-white/80' : ''}`}
		>
			{label || style?.label}
		</Badge>
	);
}
