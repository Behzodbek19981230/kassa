import { useState } from 'react';
import { Badge, Button, Combobox, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, Pager, Pair, TableStatus, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import PaymentModal from '@/pages/Logistics/DebtsPage/PaymentModal';
import PaymentsPanel from '@/pages/Logistics/DebtsPage/PaymentsPanel';
import { toDollarPerYuan } from '@/pages/Logistics/money';
import { DEBT_TYPE_LABELS, DEBT_TYPE_OPTIONS, FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useLogisticsAccountListQuery } from '@/services/logistics/logistics.queries';
import type { DebtPartyType, LogisticsDebtAccount } from '@/services/logistics/logistics.types';

/** "Qarzlar": what we owe consignors, transport and customs companies. Kept in yuan; dollars are at today's rate. */
export default function LogisticsDebtsPage() {
	const { canWrite } = useCurrentCompany();
	const list = useListParams({ defaultLimit: 100 });
	const payments = useListParams({ defaultLimit: 25, prefix: 'payment_' });
	const type = list.get('type');
	const search = list.get('search');
	/** Debt account whose payments are listed below; none: all. */
	const accountId = toId(list.get('account'));
	const [paying, setPaying] = useState<LogisticsDebtAccount | null>(null);

	const filters = {
		type: (type as DebtPartyType) || undefined,
		search: search || undefined,
	};
	const query = useLogisticsAccountListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const total = query.data?.total;

	return (
		<>
			<Panel title='Qarzlar' actions={<ExportButtons path='debt' params={filters} name='logistika-qarzlar' />}>
				<Filters>
					<Filter label='Kimga'>
						<Combobox
							value={type}
							onChange={(value) => list.set({ type: value })}
							options={DEBT_TYPE_OPTIONS}
							placeholder='Barchasi'
							className={FILTER_FIELD_CLASS}
							clearable
						/>
					</Filter>
					<Filter label='Firma'>
						<SearchInput label='Firma nomi' value={search} onChange={(value) => list.set({ search: value })} />
					</Filter>
				</Filters>

				<div className='overflow-x-auto'>
					<Table>
						<TableHeader>
							<TableRow>
								<Th>Firma</Th>
								<Th>Turi</Th>
								<Th num>Hisoblangan</Th>
								<Th num>Kamomad ayrildi</Th>
								<Th num>To'langan</Th>
								<Th num>Qarz</Th>
								<Th>Amal</Th>
							</TableRow>
						</TableHeader>
						<TableBody>
							<TableStatus query={query} count={rows.length} colSpan={7} empty="Qarz yo'q" />
							{rows.map((account) => (
								<TableRow key={account.id}>
									<Td strong>{account.party_name}</Td>
									<Td>{account.types.map((t) => DEBT_TYPE_LABELS[t] ?? t).join(', ')}</Td>
									<Td num>
										<Pair sum={account.charged_sum} />
									</Td>
									<Td num>{Number(account.deducted_sum.yuan) !== 0 && <Pair sum={account.deducted_sum} />}</Td>
									<Td num>
										<Pair sum={account.paid_sum} />
									</Td>
									<Td num strong>
										<Pair sum={account.balance_sum} />
										{account.owes_us && <Badge variant='primary'>Bizga qarz</Badge>}
									</Td>
									<Td>
										<div className='flex gap-1.5'>
											{canWrite && account.can_pay && (
												<Button type='button' variant='success' onClick={() => setPaying(account)}>
													To'lash
												</Button>
											)}
											<Button type='button' variant='white' onClick={() => payments.set({ account: String(account.id) })}>
												To'lovlari
											</Button>
										</div>
									</Td>
								</TableRow>
							))}
							{total && rows.length > 0 && (
								<TableRow className={TOTAL_ROW_CLASS}>
									<Td colSpan={2}>Jami</Td>
									<Td num>
										<Pair sum={total.charged_sum} />
									</Td>
									<Td num>
										<Pair sum={total.deducted_sum} />
									</Td>
									<Td num>
										<Pair sum={total.paid_sum} />
									</Td>
									<Td num>
										<Pair sum={total.balance_sum} />
									</Td>
									<Td />
								</TableRow>
							)}
						</TableBody>
					</Table>
				</div>
				<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />
			</Panel>

			<PaymentsPanel
				list={payments}
				accountId={accountId}
				accountName={rows.find((account) => account.id === accountId)?.party_name}
			/>

			{paying && (
				<PaymentModal account={paying} rate={toDollarPerYuan(query.data?.rate)} onClose={() => setPaying(null)} />
			)}
		</>
	);
}
