import { FaPlus } from 'react-icons/fa';
import { Button, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import { Td, Th } from '@/pages/Logistics/components/shared';
import { formatDollar, formatYuan } from '@/pages/Logistics/money';
import type { DocumentExpense } from '@/services/logistics/logistics.types';

/** Expenses of a cargo or a trip. `onAdd` is left out for users who may not add one. */
export default function ExpensesTable({ expenses, onAdd }: { expenses: DocumentExpense[]; onAdd?: () => void }) {
	return (
		<Panel
			title='Xarajatlar'
			actions={
				onAdd && (
					<Button type='button' variant='danger' size='sm' onClick={onAdd}>
						<FaPlus className='mr-1.5' /> Xarajat qo'shish
					</Button>
				)
			}
		>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Xarajat</Th>
							<Th>Kimga</Th>
							<Th>Izoh</Th>
							<Th num>Narxi, ¥</Th>
							<Th num>Narxi, $</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						{expenses.length === 0 && (
							<TableRow>
								<Td colSpan={5} className='text-center'>
									Xarajat kiritilmagan
								</Td>
							</TableRow>
						)}
						{expenses.map((expense) => (
							<TableRow key={expense.id}>
								<Td strong>
									{expense.kind_display}
									{Number(expense.percent) > 0 && `, ${formatNumber(Number(expense.percent))}%`}
									{expense.is_added && (
										<small className='block font-normal text-ca-text'>keyin qo'shilgan</small>
									)}
								</Td>
								<Td>{expense.logistics_company_name || '—'}</Td>
								<Td>{expense.note}</Td>
								<Td num strong>
									{formatYuan(expense.amount_yuan)}
								</Td>
								<Td num>{formatDollar(expense.amount_dollar)}</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</Panel>
	);
}
