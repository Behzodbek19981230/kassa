import { useState } from 'react';
import { Button, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { ConfirmModal, Money, Pager, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { formatYuan, toDollarPerYuan } from '@/pages/Logistics/money';
import type { useListParams } from '@/pages/Logistics/useListParams';
import { useDeleteLogisticsPaymentMutation, useLogisticsPaymentListQuery } from '@/services/logistics/logistics.queries';
import type { LogisticsPayment } from '@/services/logistics/logistics.types';

interface PaymentsPanelProps {
	list: ReturnType<typeof useListParams>;
	/** Only this debt account's payments; undefined: every firm's. */
	accountId?: number;
	accountName?: string;
}

export default function PaymentsPanel({ list, accountId, accountName }: PaymentsPanelProps) {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const query = useLogisticsPaymentListQuery({ account: accountId, page: list.page, limit: list.limit });
	const deleteMutation = useDeleteLogisticsPaymentMutation();
	const [deleting, setDeleting] = useState<LogisticsPayment | null>(null);
	const rows = query.data?.results ?? [];
	const firm = accountName ?? rows[0]?.party_name ?? '';

	return (
		<Panel
			title={accountId ? `To'lovlar: ${firm}` : "To'lovlar"}
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					{accountId && (
						<Button variant='white' size='sm' onClick={() => list.set({ account: '' })}>
							Hammasini ko'rsatish
						</Button>
					)}
					<ExportButtons path='payment' params={{ account: accountId }} name='logistika-tolovlar' />
				</div>
			}
		>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Sana</Th>
							<Th>Firma</Th>
							<Th num>Summa</Th>
							<Th num>Kurs</Th>
							<Th>Izoh</Th>
							<Th>Kim kiritgan</Th>
							{canWrite && <Th>Amal</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={canWrite ? 7 : 6} empty="To'lov yo'q" />
						{rows.map((payment) => (
							<TableRow key={payment.id}>
								<Td>{formatDate(payment.date)}</Td>
								<Td strong>{payment.party_name}</Td>
								<Td num strong>
									<Money yuan={payment.amount_yuan} dollar={payment.amount_dollar} />
								</Td>
								<Td num>{toDollarPerYuan(payment.rate).toFixed(4)}</Td>
								<Td>{payment.note}</Td>
								<Td>{payment.created_by_name}</Td>
								{canWrite && (
									<Td>
										<Button
											type='button'
											variant='danger'
											onClick={() => {
												deleteMutation.reset();
												setDeleting(payment);
											}}
										>
											Bekor qilish
										</Button>
									</Td>
								)}
							</TableRow>
						))}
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
								notify({ title: "To'lov bekor qilindi" });
								setDeleting(null);
							},
						})
					}
				>
					{deleting.party_name}, {formatDate(deleting.date)}, {formatYuan(deleting.amount_yuan)}. Bu summa yana qarzga
					qaytadi.
				</ConfirmModal>
			)}
		</Panel>
	);
}
