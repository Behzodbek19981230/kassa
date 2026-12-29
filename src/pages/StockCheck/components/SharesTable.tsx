import { Link } from 'react-router-dom';
import { Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { FIRM_LABEL, formatSum } from '@/pages/StockCheck/options';
import type { ShareTotal } from '@/services/stock-check/stock-check.types';

const total = (shares: ShareTotal[], key: 'count' | 'amount' | 'this_month' | 'later') =>
	shares.reduce((sum, share) => sum + (share[key] ?? 0), 0);

/** The employee's payroll page, in the first month the penalty is taken from. */
function payrollPath(share: ShareTotal) {
	const [first] = share.months;
	return `/system/users/${share.user}/payroll${first ? `?year=${first.year}&month=${first.month}` : ''}`;
}

function Who({ share, linked }: { share: ShareTotal; linked: boolean }) {
	if (share.is_firm) return share.name || FIRM_LABEL;
	if (share.cancelled) {
		return (
			<>
				{FIRM_LABEL} <span className='font-normal text-ca-text'>({share.name} jarimasi o'chirilgan)</span>
			</>
		);
	}
	return (
		<>
			{linked ? (
				<Link to={payrollPath(share)} className='text-ca-theme underline'>
					{share.name}
				</Link>
			) : (
				share.name
			)}{' '}
			<span className='font-normal text-ca-text'>{share.role}</span>
		</>
	);
}

/** "Kamomad kim zimmasida". `linked`: names lead to the payroll page, where the penalty already is. */
export default function SharesTable({ shares, linked = false }: { shares: ShareTotal[]; linked?: boolean }) {
	if (shares.length === 0) return null;
	return (
		<>
			<h3 className='mt-5 mb-2 text-sm font-semibold text-ca-heading'>Kamomad kim zimmasida</h3>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Kim</Th>
							<Th num>Soni</Th>
							<Th num>Asl narxda</Th>
							<Th num>Shu oy oyligidan</Th>
							<Th num>Keyingi oyga</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						{shares.map((share) => {
							const fromSalary = !share.is_firm && !share.cancelled;
							return (
								<TableRow key={`${share.user}-${Boolean(share.cancelled)}`}>
									<Td strong>
										<Who share={share} linked={linked} />
									</Td>
									<Td num>{formatNumber(share.count)}</Td>
									<Td num>{formatSum(share.amount)}</Td>
									<Td num>{fromSalary && formatSum(share.this_month)}</Td>
									<Td num>{fromSalary && formatSum(share.later)}</Td>
								</TableRow>
							);
						})}
						<TableRow className={TOTAL_ROW_CLASS}>
							<Td>Jami</Td>
							<Td num>{formatNumber(total(shares, 'count'))}</Td>
							<Td num>{formatSum(total(shares, 'amount'))}</Td>
							<Td num>{formatSum(total(shares.filter((share) => !share.cancelled), 'this_month'))}</Td>
							<Td num>{formatSum(total(shares.filter((share) => !share.cancelled), 'later'))}</Td>
						</TableRow>
					</TableBody>
				</Table>
			</div>
		</>
	);
}
