import { useState } from 'react';
import { Button, Combobox, Panel, PriceInput, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import { generateId } from '@/lib/utils';
import { BackTitle } from '@/pages/Logistics/components/BackButton';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { ConfirmModal, hasField, Pager, Pair, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { formatCount } from '@/pages/Logistics/money';
import { useListParams } from '@/pages/Logistics/useListParams';
import { useResolveShortageMutation, useShortageListQuery } from '@/services/logistics/logistics.queries';
import { ENTRIES_PATH, useCameFrom } from '@/pages/Logistics/useGoBack';
import type { LogisticsShortage, ResolveReason } from '@/services/logistics/logistics.types';

/** What each reason does, shown before it is confirmed: a closed reason can't be undone. */
const CONSEQUENCES: Record<ResolveReason, string> = {
	found: "O'z tannarxida skladga kiradi.",
	undersent: "Logistika skladiga qaytadi, yo'l xarajati kelganiga qo'shiladi.",
	lost: 'Puli shu reys transportining qarzidan ayriladi.',
	oversent: "Ortig'i logistika skladidan olinib, skladga kiradi.",
	miscount: "Farq yopiladi, boshqa hech narsa o'zgarmaydi.",
};

interface Draft {
	quantity?: string;
	reason?: string;
}

interface Confirming {
	row: LogisticsShortage;
	reason: ResolveReason;
	label: string;
	quantity: number;
	requestKey: string;
}

export default function ShortagesPanel({ trip }: { trip?: number }) {
	const { notify } = useNotification();
	/** Set when opened by a trip's "Sababini kiritish"; the menu opens this page without a way back. */
	const cameFrom = useCameFrom();
	const { canWrite } = useCurrentCompany();
	const { isSuperAdmin, canResolveLogisticsShortage } = usePermissions();
	const canResolve = canResolveLogisticsShortage && canWrite;
	const list = useListParams({ prefix: 'shortage_' });
	const query = useShortageListQuery({ trip, page: list.page, limit: list.limit });
	const mutation = useResolveShortageMutation();
	const [drafts, setDrafts] = useState<Record<number, Draft>>({});
	const [confirming, setConfirming] = useState<Confirming | null>(null);

	const rows = query.data?.results ?? [];
	const showMoney = hasField(rows, 'waiting_sum', isSuperAdmin);
	const setDraft = (id: number, patch: Draft) => setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

	function askConfirmation(row: LogisticsShortage) {
		const draft = drafts[row.id];
		const open = Number(row.open_quantity);
		const quantity = Number(draft?.quantity ?? open);
		const reason = row.reasons.find((r) => r.value === draft?.reason);
		if (!reason) return notify({ title: 'Sababini tanlang' });
		if (!(quantity > 0)) return notify({ title: 'Sonini kiriting' });
		if (quantity > open) return notify({ title: `Faqat ${formatCount(open)} ta kutmoqda` });
		mutation.reset();
		setConfirming({ row, reason: reason.value, label: reason.label, quantity, requestKey: generateId() });
	}

	async function handleResolve() {
		if (!confirming) return;
		const { row, reason, quantity, requestKey } = confirming;
		try {
			await mutation.mutateAsync({ id: row.id, payload: { reason, quantity, note: '', request_key: requestKey } });
			setDrafts(({ [row.id]: _done, ...rest }) => rest);
			setConfirming(null);
			notify({ title: 'Sababi saqlandi', text: `${row.code}: ${confirming.label}, ${formatCount(quantity)} ta` });
		} catch {
			// The dialog stays open and shows mutation.error.
		}
	}

	return (
		<Panel
			title={cameFrom ? <BackTitle fallback={ENTRIES_PATH}>Kutayotgan kamomadlar</BackTitle> : 'Kutayotgan kamomadlar'}
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					{trip && (
						<Button variant='white' size='sm' onClick={() => list.set({ trip: '' })}>
							{rows[0] ? `Faqat ${rows[0].trip_number}` : 'Bitta reys'}: hammasini ko'rsatish
						</Button>
					)}
					<ExportButtons path='shortage' params={{ trip }} name='logistika-kamomad' />
				</div>
			}
		>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Reys</Th>
							<Th>Zavod kodi</Th>
							<Th>Bizdagi tovar</Th>
							<Th>Sklad</Th>
							<Th num>Jo'natilgan</Th>
							<Th num>Sanaldi</Th>
							<Th num>Kutmoqda</Th>
							{showMoney && <Th num>Summasi</Th>}
							{canResolve && (
								<>
									<Th num>Soni</Th>
									<Th>Sababi</Th>
									<Th>Amal</Th>
								</>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus
							query={query}
							count={rows.length}
							colSpan={7 + (showMoney ? 1 : 0) + (canResolve ? 3 : 0)}
							empty="Kutayotgan kamomad yo'q"
						/>
						{rows.map((row) => (
							<TableRow key={row.id}>
								<Td strong>{row.trip_number}</Td>
								<Td strong>{row.code}</Td>
								<Td>{row.warehouse_name}</Td>
								<Td>{row.type_sklad_name}</Td>
								<Td num>{formatCount(row.quantity)}</Td>
								<Td num>{formatCount(row.counted_quantity)}</Td>
								<Td num strong className={row.kind === 'surplus' ? 'text-ca-theme' : 'text-ca-red'}>
									{row.kind === 'surplus' ? '+' : '−'}
									{formatCount(row.open_quantity)}
								</Td>
								{showMoney && (
									<Td num>
										<Pair sum={row.waiting_sum} />
									</Td>
								)}
								{canResolve && (
									<>
										<Td className='w-[100px]'>
											<PriceInput
												aria-label={`${row.code}: soni`}
												className='text-right'
												decimals={0}
												value={drafts[row.id]?.quantity ?? String(Number(row.open_quantity))}
												onChange={(value) => setDraft(row.id, { quantity: value.replace('.', '') })}
											/>
										</Td>
										<Td className='min-w-[190px]'>
											<Combobox
												value={drafts[row.id]?.reason ?? ''}
												onChange={(reason) => setDraft(row.id, { reason })}
												options={row.reasons}
												placeholder='Tanlang'
											/>
										</Td>
										<Td>
											<Button variant='success' onClick={() => askConfirmation(row)}>
												Saqlash
											</Button>
										</Td>
									</>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />

			{confirming && (
				<ConfirmModal
					title={`${confirming.row.trip_number}, ${confirming.row.code}: ${confirming.label}`}
					confirmLabel='Tasdiqlash'
					variant='success'
					loading={mutation.isPending}
					error={mutation.error}
					onClose={() => setConfirming(null)}
					onConfirm={handleResolve}
				>
					<p>
						<b className='text-ca-heading'>{formatCount(confirming.quantity)} ta.</b> {CONSEQUENCES[confirming.reason]}
					</p>
					<p className='mt-2 font-semibold text-ca-red'>Buni keyin bekor qilib bo'lmaydi.</p>
				</ConfirmModal>
			)}
		</Panel>
	);
}
