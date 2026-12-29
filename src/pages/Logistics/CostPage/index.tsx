import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Panel } from '@/components/ui';
import { formatDate } from '@/lib/date';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { PageStatus, Pair } from '@/pages/Logistics/components/shared';
import { formatCount, formatDollar, formatYuan } from '@/pages/Logistics/money';
import { ENTRIES_PATH } from '@/pages/Logistics/useGoBack';
import { useLogisticsCostQuery } from '@/services/logistics/logistics.queries';
import type { CostBreakdown, MoneyPair } from '@/services/logistics/logistics.types';

const TINTS = {
	transport: 'bg-ca-orange/10',
	customs: 'bg-ca-red/10',
	extra: 'bg-ca-theme/10',
} as const;

function Line({ label, tint, children }: { label: ReactNode; tint?: keyof typeof TINTS; children: ReactNode }) {
	return (
		<div
			className={cn(
				'flex justify-between gap-3 border-b border-ca-border px-3 py-2 text-xs',
				tint && TINTS[tint],
			)}
		>
			<span>{label}</span>
			<span className='text-right font-semibold whitespace-nowrap text-ca-heading tabular-nums'>{children}</span>
		</div>
	);
}

function Card({
	title,
	resultLabel,
	result,
	final,
	children,
}: {
	title: string;
	resultLabel: string;
	result: ReactNode;
	final?: boolean;
	children: ReactNode;
}) {
	return (
		<div className='mb-3 overflow-hidden rounded-[3px] bg-ca-silver-light'>
			<div className={cn('px-3 py-2 text-xs font-semibold text-white', final ? 'bg-ca-green' : 'bg-ca-theme')}>{title}</div>
			{children}
			<div className='flex items-baseline justify-between gap-3 px-3 py-2.5 font-semibold text-ca-heading'>
				<span className='text-xs'>{resultLabel}</span>
				<span className='text-right text-lg tabular-nums'>{result}</span>
			</div>
		</div>
	);
}

function Step({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className='min-w-0'>
			<h3 className='mb-2 text-sm font-semibold'>{title}</h3>
			{children}
		</section>
	);
}

const Missing = () => <div className='rounded-[3px] bg-ca-silver-light p-4 text-center text-xs'>Ma'lumot yo'q</div>;

/** Goods + expenses = total, the same on the factory and the trip steps. */
function BreakdownLines({ step, goodsLabel, extraPercent }: { step: CostBreakdown; goodsLabel: string; extraPercent?: string | null }) {
	return (
		<>
			<Line label={goodsLabel}>
				<Pair sum={step.goods_sum} />
			</Line>
			<Line label='Transport' tint='transport'>
				<Pair sum={step.transport_sum} />
			</Line>
			<Line label='Rastamojka' tint='customs'>
				<Pair sum={step.customs_sum} />
			</Line>
			<Line label={`Qo'shimcha${Number(extraPercent) > 0 ? ` ${formatNumber(Number(extraPercent))}%` : ''}`} tint='extra'>
				<Pair sum={step.extra_sum} />
			</Line>
			{Number(step.other_sum?.yuan ?? 0) > 0 && (
				<Line label='Boshqa'>
					<Pair sum={step.other_sum} />
				</Line>
			)}
			<Line label='Jami'>
				<Pair sum={step.total_sum} />
			</Line>
		</>
	);
}

const times = (quantity: number, unit: MoneyPair | null) =>
	`${formatCount(quantity)}${unit ? ` × ${formatYuan(unit.yuan, 4)}` : ' ta'}`;

/** "Qanday chiqdi?": the four steps from the factory price to the cost in our sklad. */
export default function LogisticsCostPage() {
	const warehouseId = Number(useParams().warehouseId);
	const query = useLogisticsCostQuery(warehouseId);
	const data = query.data;
	if (!data) return <PageStatus query={query} backTo={ENTRIES_PATH} />;

	const { factory, logistics, trip, home } = data;
	const homePrice = home?.unit_price;
	const homeUnit = typeof homePrice === 'object' ? homePrice?.dollar : homePrice;

	return (
		<>
			<Panel
				title={<BackTitle fallback={ENTRIES_PATH}>{`Asl narx qanday chiqdi: ${data.warehouse_name ?? `#${warehouseId}`}`}</BackTitle>}
				actions={<ExportButtons path={`cost/${warehouseId}`} name='asl-narx' />}
			>
				<div className='flex flex-wrap gap-x-8 gap-y-2 text-sm'>
					<div>
						Hozirgi asl narx:{' '}
						<b className='text-ca-heading'>{data.cost_dollar ? formatDollar(data.cost_dollar, 4) : '—'}</b>
					</div>
					<div>
						Hozirgi qoldiq: <b className='text-ca-heading'>{formatCount(data.quantity)} ta</b>
					</div>
				</div>
				{home && Number(home.new_cost_dollar) !== Number(data.cost_dollar) && (
					<p className='mt-2 text-xs'>
						Hozirgi asl narx oxirgi kirimdagidan farq qiladi: undan keyin ichki import, vozvrat yoki xarajat bo'lgan.
					</p>
				)}
			</Panel>

			<div className='grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4'>
				<Step title='1. Zavoddan yuk'>
					{factory.length === 0 && <Missing />}
					{factory.map((step) => (
						<Card
							key={step.cargo_number}
							title={`${step.cargo_number}: ${formatCount(step.quantity)} ta`}
							resultLabel='1 tasi'
							result={<Pair sum={step.unit_total} digits={4} />}
						>
							<BreakdownLines step={step} goodsLabel='Zavod narxi' extraPercent={step.extra_percent} />
						</Card>
					))}
				</Step>

				<Step title='2. Logistika skladi'>
					{logistics ? (
						<Card
							title={logistics.logistics_warehouse_name ?? "O'rtacha narx"}
							resultLabel="O'rtacha"
							result={<Pair sum={logistics.new_unit} digits={4} />}
						>
							{Number(logistics.old_quantity) > 0 && (
								<Line label={`Bor edi: ${times(logistics.old_quantity, logistics.old_unit)}`}>
									<Pair sum={logistics.old_sum} />
								</Line>
							)}
							<Line label={`${logistics.cargo_number ?? 'Yangi'}: ${times(logistics.quantity, logistics.unit_price)}`}>
								<Pair sum={logistics.amount_sum} />
							</Line>
							<Line label={`Jami ${formatCount(logistics.new_quantity)} ta`}>
								<Pair sum={logistics.new_sum} />
							</Line>
						</Card>
					) : (
						<Missing />
					)}
				</Step>

				<Step title="3. O'zbekistonga yo'l">
					{trip ? (
						<Card
							title={`${trip.trip_number ?? 'Oxirgi reys'}: ${formatCount(trip.quantity)} ta ${trip.counted ? 'kirdi' : "yo'lda"}`}
							resultLabel='1 tasi'
							result={<Pair sum={trip.unit_total} digits={4} />}
						>
							<BreakdownLines step={trip} goodsLabel='Skladdan narxi' />
						</Card>
					) : (
						<Missing />
					)}
				</Step>

				<Step title='4. Bizning sklad'>
					{home ? (
						<Card
							title={['Oxirgi kirim', home.trip_number, home.date && formatDate(home.date)].filter(Boolean).join(', ')}
							final
							resultLabel='Asl narx'
							result={home.new_cost_dollar ? formatDollar(home.new_cost_dollar, 4) : '—'}
						>
							{Number(home.old_quantity) > 0 && (
								<Line label='Skladda bor edi'>
									{formatCount(home.old_quantity)} × {formatDollar(home.old_cost_dollar, 4)}
								</Line>
							)}
							<Line label='Yangi'>
								{formatCount(home.quantity)}
								{homeUnit && ` × ${formatDollar(homeUnit, 4)}`}
								<small className='block font-normal text-ca-text'>{formatDollar(home.amount_dollar)}</small>
							</Line>
							<Line label='Jami soni'>{formatCount(home.new_quantity)} ta</Line>
						</Card>
					) : (
						<Missing />
					)}
				</Step>
			</div>
		</>
	);
}
