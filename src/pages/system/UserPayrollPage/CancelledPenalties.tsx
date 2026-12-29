import { Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Td, Th } from '@/pages/Logistics/components/shared';
import { fmtDateTime, fmtDollar, MONTH_NAMES } from '@/pages/system/UserPayrollPage/utils';
import { useCancelledPenaltiesQuery } from '@/services/stock-check/stock-check.queries';

/** Stock check penalties of the month that were deleted: struck out, the firm bears them. Nothing when there are none. */
export default function CancelledPenalties({ userId, year, month }: { userId: number; year: number; month: number }) {
	const { data: penalties = [] } = useCancelledPenaltiesQuery({ user: userId, year, month }, true);
	if (penalties.length === 0) return null;

	return (
		<div>
			<h3 className='mb-2 text-sm font-semibold text-ca-heading'>O'chirilgan jarimalar (firma zarariga o'tgan)</h3>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th num>Summa</Th>
							<Th>Sklad tekshiruvi</Th>
							<Th num>Kamomad</Th>
							<Th>Qaysi oylar oyligidan</Th>
							<Th>Kim o'chirdi</Th>
							<Th>Qachon</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						{penalties.map((penalty) => (
							<TableRow key={`${penalty.number}-${penalty.model}-${penalty.cancelled_at}`}>
								<Td num>
									<s>− {fmtDollar(penalty.amount)}</s>
								</Td>
								<Td strong>
									№ {penalty.number}, {penalty.model}
								</Td>
								<Td num>{formatNumber(penalty.count)} ta</Td>
								<Td>
									{(penalty.months ?? [])
										.map((part) => `${MONTH_NAMES[part.month - 1]} ${part.year}: ${fmtDollar(part.amount)}`)
										.join(', ')}
								</Td>
								<Td>{penalty.cancelled_by || '—'}</Td>
								<Td>{fmtDateTime(penalty.cancelled_at)}</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</div>
	);
}
