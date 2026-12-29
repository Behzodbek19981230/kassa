import { useMemo, useState } from 'react';
import { FaTrash } from 'react-icons/fa';
import {
	Button,
	Combobox,
	DatePicker,
	Panel,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import {
	ConfirmModal,
	Filter,
	Filters,
	Money,
	Pager,
	Pair,
	TableStatus,
	Td,
	Th,
	TOTAL_ROW_CLASS,
} from '@/pages/Logistics/components/shared';
import { formatDollar, formatYuan, toDollarPerYuan } from '@/pages/Logistics/money';
import {
	DEBT_GROUP_LABELS,
	DEBT_GROUP_OPTIONS,
	FILTER_FIELD_CLASS,
	NO_KASSA_LABEL,
	PAYMENT_KASSA_LABELS,
	PAYMENT_KASSA_OPTIONS,
} from '@/pages/Logistics/options';
import { useCameFrom } from '@/pages/Logistics/useGoBack';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import {
	useAllLogisticsAccountsQuery,
	useDeleteLogisticsPaymentMutation,
	useLogisticsPaymentListQuery,
} from '@/services/logistics/logistics.queries';
import type { DebtPartyGroup, LogisticsPayment, PaymentKassaType } from '@/services/logistics/logistics.types';

const kassaName = (payment: LogisticsPayment) =>
	payment.kassa_type ? payment.kassa_type_display || PAYMENT_KASSA_LABELS[payment.kassa_type] : NO_KASSA_LABEL;

export default function PaymentsPanel() {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const cameFrom = useCameFrom();
	const list = useListParams();
	const type = list.get('type');
	const account = list.get('account');
	const kassa = list.get('kassa');
	const dateFrom = list.get('date_from');
	const dateTo = list.get('date_to');
	const search = list.get('search');
	const [deleting, setDeleting] = useState<LogisticsPayment | null>(null);
	const deleteMutation = useDeleteLogisticsPaymentMutation();

	const filters = {
		type: (type as DebtPartyGroup) || undefined,
		account: toId(account),
		kassa_type: toId(kassa) as PaymentKassaType | undefined,
		date_from: dateFrom || undefined,
		date_to: dateTo || undefined,
		search: search || undefined,
	};
	const query = useLogisticsPaymentListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];
	const total = query.data?.total_sum;

	const accountsQuery = useAllLogisticsAccountsQuery({ type: filters.type });
	const accountOptions = useMemo(
		() => (accountsQuery.data?.results ?? []).map((item) => ({ value: String(item.id), label: item.party_name })),
		[accountsQuery.data],
	);

	const title = "To'lovlar tarixi";

	return (
		<Panel
			// "Tarixi" on a debt opens this tab for one firm; back returns to that debt list.
			title={cameFrom ? <BackTitle fallback='/logistics/debts'>{title}</BackTitle> : title}
			actions={<ExportButtons path='payment' params={filters} name='qarz-tolovlari' />}
		>
			<Filters>
				<Filter label='Turi'>
					<Combobox
						value={type}
						onChange={(value) => list.set({ type: value, account: '' })}
						options={DEBT_GROUP_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Kimga'>
					<Combobox
						value={account}
						selectedLabel={rows.find((payment) => String(payment.account) === account)?.party_name}
						onChange={(value) => list.set({ account: value })}
						options={accountOptions}
						emptyText={accountsQuery.isLoading ? 'Yuklanmoqda...' : undefined}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Kassa'>
					<Combobox
						value={kassa}
						onChange={(value) => list.set({ kassa: value })}
						options={PAYMENT_KASSA_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Sanadan'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateFrom} onChange={(value) => list.set({ date_from: value })} />
				</Filter>
				<Filter label='Sanagacha'>
					<DatePicker className={FILTER_FIELD_CLASS} value={dateTo} onChange={(value) => list.set({ date_to: value })} />
				</Filter>
				<Filter label='Qidirish'>
					<SearchInput
						label='Firma nomi yoki izoh'
						placeholder='Firma nomi, izoh'
						value={search}
						onChange={(value) => list.set({ search: value })}
					/>
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Sana</Th>
							<Th>Kimga</Th>
							<Th>Turi</Th>
							<Th>Kassa</Th>
							<Th>Izoh</Th>
							<Th>Kim kiritgan</Th>
							<Th num>Kurs</Th>
							<Th num>To'landi</Th>
							{canWrite && <Th className='w-px'>Amal</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={canWrite ? 9 : 8} empty="To'lov yo'q" />
						{rows.map((payment) => (
							<TableRow key={payment.id}>
								<Td className='whitespace-nowrap'>{formatDate(payment.date)}</Td>
								<Td strong>{payment.party_name}</Td>
								<Td>{DEBT_GROUP_LABELS[payment.party_type] ?? payment.party_type}</Td>
								<Td>{kassaName(payment)}</Td>
								<Td>{payment.note}</Td>
								<Td>{payment.created_by_name}</Td>
								<Td num>1 ¥ = {Number(toDollarPerYuan(payment.rate).toFixed(6))} $</Td>
								<Td num strong>
									<Money yuan={payment.amount_yuan} dollar={payment.amount_dollar} />
								</Td>
								{canWrite && (
									<Td>
										<Button
											type='button'
											variant='danger'
											size='icon'
											title="To'lovni bekor qilish"
											aria-label={`${payment.party_name}: to'lovni bekor qilish`}
											onClick={() => {
												deleteMutation.reset();
												setDeleting(payment);
											}}
										>
											<FaTrash />
										</Button>
									</Td>
								)}
							</TableRow>
						))}
						{total && rows.length > 0 && (
							<TableRow className={TOTAL_ROW_CLASS}>
								<Td colSpan={7}>Jami</Td>
								<Td num>
									<Pair sum={total} />
								</Td>
								{canWrite && <Td />}
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />

			{deleting && (
				<ConfirmModal
					title="To'lovni bekor qilish"
					confirmLabel="To'lovni bekor qilish"
					loading={deleteMutation.isPending}
					error={deleteMutation.error}
					onClose={() => setDeleting(null)}
					onConfirm={() =>
						deleteMutation.mutate(deleting.id, {
							onSuccess: () => {
								notify({ title: "To'lov bekor qilindi, qarz qaytdi" });
								setDeleting(null);
							},
						})
					}
				>
					{deleting.party_name}, {formatDate(deleting.date)}: <b>{formatYuan(deleting.amount_yuan)}</b> (
					{formatDollar(deleting.amount_dollar)}). Shu summa qarzga qaytadi
					{deleting.kassa_type !== null &&
						`, ${formatDollar(deleting.amount_dollar)} esa ${kassaName(deleting)} kassasiga`}
					.
				</ConfirmModal>
			)}
		</Panel>
	);
}
