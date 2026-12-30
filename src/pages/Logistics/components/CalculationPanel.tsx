import type { ReactNode } from 'react';
import { Button, Panel } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { FormError, Pair } from '@/pages/Logistics/components/shared';
import type { CalculateResponse } from '@/services/logistics/logistics.types';

function Row({ label, big, children }: { label: string; big?: boolean; children: ReactNode }) {
	return (
		<div
			className={cn(
				'flex items-baseline justify-between gap-3 border-b border-ca-border py-1.5 text-xs',
				big && 'border-0 text-sm font-semibold text-ca-heading',
			)}
		>
			<span>{label}</span>
			<span className='text-right font-semibold text-ca-heading tabular-nums'>{children}</span>
		</div>
	);
}

interface CalculationPanelProps {
	/** `…/calculate/` of the current form. The totals always come from the backend, so they match what gets saved. */
	query: { data?: CalculateResponse; isError: boolean; error: unknown };
	/** The totals shown don't include the latest edits yet. */
	stale: boolean;
	formError: string;
	goodsLabel: string;
	submitLabel: string;
	submitting: boolean;
	disabled: boolean;
	onSubmit: () => void;
}

/** The "Hisob" block under the cargo and trip forms. Expenses are not in it: they are typed when the goods are counted. */
export default function CalculationPanel({
	query,
	stale,
	formError,
	goodsLabel,
	submitLabel,
	submitting,
	disabled,
	onSubmit,
}: CalculationPanelProps) {
	const data = query.isError ? undefined : query.data;
	const calculationError = query.isError ? getApiErrorMessage(query.error, "Hisoblab bo'lmadi") : '';

	return (
		<Panel title='Hisob'>
			<div className={cn('transition-opacity', stale && 'opacity-50')} aria-busy={stale}>
				<Row label='Hajm'>{data && `${formatNumber(data.volume_m3, 2)} m³`}</Row>
				<Row label="Og'irlik">{data && `${formatNumber(data.weight_kg, 1)} kg`}</Row>
				<Row label={goodsLabel} big>
					<Pair sum={data?.goods_sum} />
				</Row>
			</div>
			<div className='mt-3'>
				<FormError message={formError || calculationError} />
				<Button type='button' variant='danger' size='lg' className='w-full' loading={submitting} disabled={disabled} onClick={onSubmit}>
					{submitLabel}
				</Button>
			</div>
		</Panel>
	);
}
