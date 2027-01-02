import type { ReactNode } from 'react';
import { FaPlus, FaTimes } from 'react-icons/fa';
import {
	Button,
	Checkbox,
	Combobox,
	FixedTable,
	Input,
	Panel,
	PriceInput,
	TableBody,
	TableHeader,
	TableRow,
} from '@/components/ui';
import { AmountInput } from '@/pages/Logistics/components/DualAmountInput';
import { Money, Td, Th } from '@/pages/Logistics/components/shared';
import {
	addSums,
	type ExpenseRow,
	expenseRowError,
	hasTransport,
	MAX_EXPENSES,
	newExpenseRow,
	percentError,
	percentOf,
	type Sum,
	sumExpenses,
} from '@/pages/Logistics/CountPage/expenseRows';
import { formatDollar, formatYuan, formatYuanRate } from '@/pages/Logistics/money';
import { loadActiveCompanyOptions } from '@/pages/Logistics/options';

/** Xarajat, yuan, dollar, kimga, amal */
const COLUMN_WIDTHS = [220, 150, 150, 220, 50];

const KIND_LABELS: Record<ExpenseRow['kind'], string> = {
	transport: 'Transport',
	customs: 'Rastamojka',
	other: 'Boshqa xarajat',
};

function Total({ label, sum, big }: { label: string; sum: Sum; big?: boolean }) {
	return (
		<div className={big ? 'ml-auto text-right' : undefined}>
			<div className='text-[11px] text-ca-text'>{label}</div>
			<div className={`font-semibold text-ca-heading tabular-nums ${big ? 'text-lg' : 'text-sm'}`}>
				<Money yuan={sum.yuan} dollar={sum.dollar} />
			</div>
		</div>
	);
}

interface ExpensesEditorProps {
	title: ReactNode;
	rows: ExpenseRow[];
	onChange: (rows: ExpenseRow[]) => void;
	/** null: a cargo, which has no extra percent. */
	percent: string | null;
	onPercentChange: (percent: string) => void;
	noTransport: boolean;
	onNoTransportChange: (checked: boolean) => void;
	/** Today's rate, dollars per 1 yuan: expenses are saved at the rate of the day of the count. */
	rate: number;
	goodsLabel: string;
	goods: Sum;
	totalLabel: string;
	/** Trips only: the customs row, counted from the prices of 1 kg typed in the goods table. */
	customs?: {
		sum: Sum;
		company: string;
		companyName: string;
		onChange: (company: string, companyName: string) => void;
	};
}

/** The expenses of a cargo or a trip, typed while it is being received. */
export default function ExpensesEditor({
	title,
	rows,
	onChange,
	percent,
	onPercentChange,
	noTransport,
	onNoTransportChange,
	rate,
	goodsLabel,
	goods,
	totalLabel,
	customs,
}: ExpensesEditorProps) {
	const setRow = (key: string, patch: Partial<ExpenseRow>) =>
		onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
	const add = (kind: ExpenseRow['kind']) => onChange([...rows, newExpenseRow(kind)]);

	const expenses = sumExpenses(rows, rate);
	const customsSum = customs?.sum ?? { yuan: 0, dollar: 0 };
	const extra = percentOf(addSums(goods, expenses, customsSum), percent ?? '');
	const percentMessage = percentError(percent ?? '');
	const isFull = rows.length >= MAX_EXPENSES;

	return (
		<Panel
			title={title}
			actions={<span className='text-xs'>{formatYuanRate(rate) || 'Yuan kursi belgilanmagan'}</span>}
		>
			<p className='mb-3 text-xs'>¥ yoki $ dan birini yozing, ikkinchisi o'zi chiqadi.</p>
			<div className='overflow-x-auto'>
				<FixedTable widths={COLUMN_WIDTHS}>
					<TableHeader>
						<TableRow>
							<Th>Xarajat</Th>
							<Th num>Yuan, ¥</Th>
							<Th num>Dollar, $</Th>
							<Th>Kimga to'lanadi</Th>
							<Th />
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.flatMap((row, index) => {
							const label = KIND_LABELS[row.kind];
							const position = `${label}, ${index + 1}-qator`;
							const error = expenseRowError(row, index);
							const line = (
								<TableRow key={row.key}>
									<Td strong className='align-top'>
										{row.kind === 'other' ? (
											<Input
												aria-label={`Xarajat nomi, ${index + 1}-qator`}
												placeholder='Xarajat nomi'
												value={row.note}
												onChange={(e) => setRow(row.key, { note: e.target.value })}
											/>
										) : (
											<div className='py-2'>{label}</div>
										)}
										{error && <small className='mt-1 block font-normal text-ca-red'>{error}</small>}
									</Td>
									{(['yuan', 'dollar'] as const).map((currency) => (
										<Td key={currency} className='align-top'>
											<AmountInput
												currency={currency}
												label={`${position}, ${currency === 'yuan' ? 'yuan' : 'dollar'}`}
												className='text-right'
												decimals={2}
												amount={row.amount}
												onChange={(amount) => setRow(row.key, { amount })}
												rate={rate}
											/>
										</Td>
									))}
									<Td className='align-top'>
										<Combobox
											value={row.company}
											selectedLabel={row.companyName}
											onChange={(company, option) => setRow(row.key, { company, companyName: option?.label ?? '' })}
											loadOptions={loadActiveCompanyOptions}
											placeholder={row.kind === 'other' ? 'Ichki xarajat' : 'Kimga?'}
											clearable={row.kind === 'other'}
										/>
									</Td>
									<Td className='align-top'>
										{index > 0 && (
											<Button
												type='button'
												variant='danger'
												size='icon'
												title='Olib tashlash'
												aria-label={`${position}: olib tashlash`}
												onClick={() => onChange(rows.filter((other) => other.key !== row.key))}
											>
												<FaTimes />
											</Button>
										)}
									</Td>
								</TableRow>
							);
							if (!customs || index > 0) return [line];
							return [
								line,
								<TableRow key='customs'>
									<Td strong>
										Rastamojka
										<small className='block font-normal text-ca-text'>Yuqoridagi 1 kg narxlaridan yig'iladi</small>
									</Td>
									<Td num strong>
										{formatYuan(customs.sum.yuan)}
									</Td>
									<Td num strong>
										{formatDollar(customs.sum.dollar)}
									</Td>
									<Td>
										<Combobox
											value={customs.company}
											selectedLabel={customs.companyName}
											onChange={(company, option) => customs.onChange(company, option?.label ?? '')}
											loadOptions={loadActiveCompanyOptions}
											placeholder={customs.companyName || 'Kimga?'}
										/>
									</Td>
									<Td />
								</TableRow>,
							];
						})}
						{percent !== null && (
							<TableRow>
								<Td strong>
									Qo'shimcha xarajat, %
									<small className='block font-normal text-ca-text'>Tovar va hamma xarajatdan</small>
									{percentMessage && <small className='block font-normal text-ca-red'>{percentMessage}</small>}
								</Td>
								<Td>
									<PriceInput
										aria-label="Qo'shimcha xarajat, foiz"
										className='text-right'
										placeholder='0'
										value={percent}
										onChange={onPercentChange}
									/>
								</Td>
								<Td num strong>
									<Money yuan={extra.yuan} dollar={extra.dollar} />
								</Td>
								<Td colSpan={2} />
							</TableRow>
						)}
					</TableBody>
				</FixedTable>
			</div>

			{!hasTransport(rows) && (
				<div className='mt-3'>
					<Checkbox
						id='no-transport'
						label="Transport puli yo'q"
						checked={noTransport}
						onCheckedChange={onNoTransportChange}
						inline
					/>
				</div>
			)}

			<div className='mt-3 flex flex-wrap gap-2'>
				{!customs && !rows.some((row) => row.kind === 'customs') && (
					<Button type='button' variant='white' size='sm' disabled={isFull} onClick={() => add('customs')}>
						<FaPlus className='mr-1.5' /> Rastamojka
					</Button>
				)}
				<Button type='button' variant='white' size='sm' disabled={isFull} onClick={() => add('other')}>
					<FaPlus className='mr-1.5' /> Boshqa xarajat
				</Button>
			</div>

			<div className='mt-4 flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-ca-border pt-3'>
				<Total label={goodsLabel} sum={goods} />
				<Total label='Xarajatlar' sum={addSums(expenses, extra)} />
				{customs && <Total label='Rastamojka' sum={customs.sum} />}
				<Total label={totalLabel} sum={addSums(goods, expenses, customsSum, extra)} big />
			</div>
		</Panel>
	);
}
