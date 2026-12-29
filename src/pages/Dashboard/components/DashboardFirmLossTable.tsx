import { Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import type { DashboardFirmLoss } from '@/services/dashboard/dashboard.types';

const formatSum = (value: string) => (Number(value) ? `${formatNumber(value, 2)} $` : '0');

/** Shortages of the stock checks that the firm bears, by the month the model was finished in. */
export default function DashboardFirmLossTable({ firmLoss }: { firmLoss: DashboardFirmLoss }) {
	return (
		<div className='overflow-x-auto'>
			<Table>
				<TableHeader>
					<TableRow>
						<Th>Oy</Th>
						<Th num>Soni</Th>
						<Th num>Firmaga yozilgan</Th>
						<Th num>Jarimasi o'chirilgan</Th>
						<Th num>Jami</Th>
					</TableRow>
				</TableHeader>
				<TableBody>
					{firmLoss.months.map((month) => (
						<TableRow key={month.month}>
							<Td strong>{month.month_label}</Td>
							<Td num>{formatNumber(month.count)}</Td>
							<Td num>{formatSum(month.firm)}</Td>
							<Td num>{formatSum(month.cancelled)}</Td>
							<Td num strong>
								{formatSum(month.total)}
							</Td>
						</TableRow>
					))}
					<TableRow className={TOTAL_ROW_CLASS}>
						<Td>Jami</Td>
						<Td num>{formatNumber(firmLoss.count)}</Td>
						<Td num>{formatSum(firmLoss.firm)}</Td>
						<Td num>{formatSum(firmLoss.cancelled)}</Td>
						<Td num>{formatSum(firmLoss.total)}</Td>
					</TableRow>
				</TableBody>
			</Table>
		</div>
	);
}
