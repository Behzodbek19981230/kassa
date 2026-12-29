import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Combobox, Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Filter, Filters, Pager, Pair, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import PaymentModal from '@/pages/Logistics/DebtsPage/PaymentModal';
import { formatDollar, formatYuan } from '@/pages/Logistics/money';
import {
	COMPANY_DEBT_TYPE_OPTIONS,
	DEBT_BALANCE_OPTIONS,
	DEBT_TYPE_LABELS,
	FILTER_FIELD_CLASS,
} from '@/pages/Logistics/options';
import { openedFrom } from '@/pages/Logistics/useGoBack';
import { useListParams } from '@/pages/Logistics/useListParams';
import { useLogisticsAccountListQuery } from '@/services/logistics/logistics.queries';
import type {
	DebtBalance,
	DebtPartyGroup,
	DebtPartyType,
	LogisticsDebtAccount,
	MoneyPair,
} from '@/services/logistics/logistics.types';

const TEXTS = {
	consignor: { title: "Chet el jo'natuvchilariga qarzimiz", party: "Jo'natuvchi", file: 'jonatuvchi-qarzlari' },
	logistics_company: { title: 'Logistika firmalariga qarzimiz', party: 'Firma', file: 'logistika-firma-qarzlari' },
} satisfies Record<DebtPartyGroup, object>;

/** What they owe us comes as a negative balance; it is shown without the minus, next to "Bizga qarz". */
const absolute = (sum: MoneyPair): MoneyPair => ({
	yuan: String(Math.abs(Number(sum.yuan))),
	dollar: String(Math.abs(Number(sum.dollar))),
});

function SummaryCard({ label, sum, count }: { label: string; sum: MoneyPair; count?: number }) {
	const value = absolute(sum);
	return (
		<div className='min-w-[180px] flex-1 rounded-[3px] border border-ca-border px-4 py-3'>
			<div className='text-xs text-ca-text'>{label}</div>
			<div className='text-xl font-semibold text-ca-heading tabular-nums'>{formatYuan(value.yuan)}</div>
			<div className='text-xs text-ca-text tabular-nums'>
				{formatDollar(value.dollar)}
				{count !== undefined && `, ${count} ta`}
			</div>
		</div>
	);
}

/** Debts of one tab. Kept in yuan; the dollars are at today's rate, so they move a little every day. */
export default function DebtsPanel({ group }: { group: DebtPartyGroup }) {
	const navigate = useNavigate();
	const location = useLocation();
	const { canWrite } = useCurrentCompany();
	const list = useListParams({ defaultLimit: 100 });
	const isCompanies = group === 'logistics_company';
	const type = list.get('type');
	const balance = list.get('balance');
	const search = list.get('search');
	/** `account: undefined`: opened from the header, the firm is picked in the modal. */
	const [paying, setPaying] = useState<{ account?: LogisticsDebtAccount } | null>(null);

	const filters = {
		type: (isCompanies && (type as DebtPartyType)) || group,
		balance: (balance as DebtBalance) || undefined,
		search: search || undefined,
	};
	const query = useLogisticsAccountListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const summary = query.data?.summary;
	const texts = TEXTS[group];

	return (
		<Panel
			title={texts.title}
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					<ExportButtons path='debt' params={filters} name={texts.file} />
					{canWrite && (
						<Button type='button' variant='success' size='sm' onClick={() => setPaying({})}>
							Qarz to'lash
						</Button>
					)}
				</div>
			}
		>
			<Filters>
				{isCompanies && (
					<Filter label='Turi'>
						<Combobox
							value={type}
							onChange={(value) => list.set({ type: value })}
							options={COMPANY_DEBT_TYPE_OPTIONS}
							placeholder='Barchasi'
							className={FILTER_FIELD_CLASS}
							clearable
						/>
					</Filter>
				)}
				<Filter label='Holati'>
					<Combobox
						value={balance}
						onChange={(value) => list.set({ balance: value })}
						options={DEBT_BALANCE_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Nomi'>
					<SearchInput label='Nomi' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			{summary && (
				<div className='mb-4 flex flex-wrap gap-3'>
					<SummaryCard label='Qarzimiz' sum={summary.debt_sum} count={summary.debt_count} />
					{summary.credit_count > 0 && (
						<SummaryCard label='Bizga qarz' sum={summary.credit_sum} count={summary.credit_count} />
					)}
					<SummaryCard label="To'langan" sum={summary.paid_sum} />
				</div>
			)}

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>{texts.party}</Th>
							{isCompanies && <Th>Turi</Th>}
							<Th num>Hisoblangan</Th>
							<Th num>Kamomad ayrildi</Th>
							<Th num>To'langan</Th>
							<Th num>Qarz</Th>
							<Th className='w-px'>Amal</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={isCompanies ? 7 : 6} empty="Qarz yo'q" />
						{rows.map((account) => (
							<TableRow key={account.id}>
								<Td strong>{account.party_name}</Td>
								{isCompanies && <Td>{account.types.map((t) => DEBT_TYPE_LABELS[t] ?? t).join(', ')}</Td>}
								<Td num>
									<Pair sum={account.charged_sum} />
								</Td>
								<Td num>{Number(account.deducted_sum.yuan) !== 0 && <Pair sum={account.deducted_sum} />}</Td>
								<Td num>
									<Pair sum={account.paid_sum} />
								</Td>
								<Td num strong>
									<Pair sum={account.owes_us ? absolute(account.balance_sum) : account.balance_sum} />
									{account.owes_us && <Badge variant='primary'>Bizga qarz</Badge>}
								</Td>
								<Td>
									<div className='flex gap-1.5'>
										{canWrite && account.can_pay && (
											<Button type='button' variant='success' onClick={() => setPaying({ account })}>
												To'lash
											</Button>
										)}
										{Number(account.paid_sum.yuan) > 0 && (
											<Button
												type='button'
												variant='white'
												onClick={() =>
													navigate(
														`/logistics/debts?tab=payments&account=${account.id}`,
														openedFrom(location.pathname + location.search),
													)
												}
											>
												Tarixi
											</Button>
										)}
									</div>
								</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />

			{paying && <PaymentModal group={group} account={paying.account} onClose={() => setPaying(null)} />}
		</Panel>
	);
}
