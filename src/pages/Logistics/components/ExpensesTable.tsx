import { useState } from 'react';
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import { Button, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import ConfirmAction from '@/pages/Logistics/components/ConfirmAction';
import EditCustomsModal from '@/pages/Logistics/components/EditCustomsModal';
import EditExpenseModal from '@/pages/Logistics/components/EditExpenseModal';
import { Td, Th } from '@/pages/Logistics/components/shared';
import { formatDollar, formatYuan } from '@/pages/Logistics/money';
import { logisticsService } from '@/services/logistics/logistics.service';
import type { DocumentExpense, TripItem } from '@/services/logistics/logistics.types';

interface ExpensesTableProps {
	expenses: DocumentExpense[];
	onAdd?: () => void;
	/** Lets the rows be changed and deleted; `rate`: dollars per 1 yuan. */
	manage?: {
		isCounted: boolean;
		rate: number;
		/** Trips only, for a `per_kg` customs row. */
		trip?: { items: TripItem[]; byCounted: boolean; noCustoms: boolean };
	};
}

const RECALCULATION_TEXT =
	'Asl narx va qarz qayta hisoblanadi. Sotilgan tovarga tushgan qismi Logistika tuzatishiga yoziladi.';

/** Expenses of a cargo or a trip. `onAdd` and `manage` are left out for users who may not change them. */
export default function ExpensesTable({ expenses, onAdd, manage }: ExpensesTableProps) {
	const [editing, setEditing] = useState<DocumentExpense | null>(null);
	const columns = manage ? 6 : 5;

	return (
		<Panel
			title='Xarajatlar'
			actions={
				onAdd && (
					<Button type='button' variant='success' size='sm' onClick={onAdd}>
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
							{manage && <Th className='w-px'>Amal</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						{expenses.length === 0 && (
							<TableRow>
								<Td colSpan={columns} className='text-center'>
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
								{manage && (
									<Td>
										<div className='flex gap-1.5'>
											<Button
												type='button'
												variant='warning'
												size='icon'
												title="O'zgartirish"
												aria-label={`${expense.kind_display}: o'zgartirish`}
												onClick={() => setEditing(expense)}
											>
												<FaPen />
											</Button>
											{!expense.per_kg && (
											<ConfirmAction
												label={<FaTrash />}
												variant='danger'
												size='icon'
												title="O'chirish"
												aria-label={`${expense.kind_display}: o'chirish`}
												heading={`Xarajatni o'chirish: ${expense.kind_display}`}
												confirmLabel="O'chirish"
												successTitle="Xarajat o'chirildi"
												run={() => logisticsService.deleteExpense(expense.id)}
											>
												<p>{manage.isCounted ? RECALCULATION_TEXT : "Xarajat o'chiriladi."}</p>
											</ConfirmAction>
											)}
										</div>
									</Td>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			{manage && editing && editing.per_kg && manage.trip && (
				<EditCustomsModal
					expense={editing}
					items={manage.trip.items}
					byCounted={manage.trip.byCounted}
					isCounted={manage.isCounted}
					rate={manage.rate}
					onClose={() => setEditing(null)}
				/>
			)}
			{manage && editing && !editing.per_kg && (
				<EditExpenseModal
					expense={editing}
					isCounted={manage.isCounted}
					rate={manage.rate}
					noCustoms={manage.trip?.noCustoms}
					onClose={() => setEditing(null)}
				/>
			)}
		</Panel>
	);
}
