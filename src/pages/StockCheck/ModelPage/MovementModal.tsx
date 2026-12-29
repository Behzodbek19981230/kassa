import type { ReactNode } from 'react';
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, ModalTitle } from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { Difference } from '@/pages/Logistics/components/Difference';
import { useCheckMovementQuery } from '@/services/stock-check/stock-check.queries';
import type { CheckMovement } from '@/services/stock-check/stock-check.types';

/** Kinds of documents whose goods are on their way to the sklad; the others are leaving it. */
const INCOMING_KINDS = ['in', 'import', 'trip'];

function Line({ label, total, children }: { label: ReactNode; total?: boolean; children: ReactNode }) {
	return (
		<div
			className={cn(
				'flex items-baseline justify-between gap-3 border-b border-ca-border py-2',
				total && 'text-sm font-semibold text-ca-heading',
			)}
		>
			<span>{label}</span>
			<span className='font-semibold text-ca-heading tabular-nums'>{children}</span>
		</div>
	);
}

function DocumentLabel({ document }: { document: CheckMovement['must']['documents'][number] }) {
	const isIncoming = INCOMING_KINDS.includes(document.key.split(':')[0]);
	const away = isIncoming ? 'hali kelmagan' : 'olib ketilgan';
	const details = [document.owner, formatDate(document.date), document.state].filter(Boolean).join(', ');
	return (
		<>
			{document.title}
			{!document.here && `, ${away}`}
			{details && <small className='block text-[11px]'>{details}</small>}
		</>
	);
}

/** Where the "Bazada" and "Bo'lishi kerak" numbers of a product come from. */
export default function MovementModal({
	checkId,
	skladProduct,
	onClose,
}: {
	checkId: number;
	skladProduct: number;
	onClose: () => void;
}) {
	const query = useCheckMovementQuery(checkId, skladProduct);
	const { data } = query;

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>
						{data ? [data.model, data.name, data.size, data.type_name].filter(Boolean).join(' ') : 'Bazadagi son'}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					{query.isLoading && 'Yuklanmoqda...'}
					{query.isError && <p className='text-ca-red'>{getApiErrorMessage(query.error, 'Xatolik yuz berdi')}</p>}
					{data && (
						<>
							<Line label={[data.movement.title, formatDate(data.movement.date)].filter(Boolean).join(', ')}>
								{formatNumber(data.movement.start)}
							</Line>
							{data.movement.rows.map((row, index) => (
								<Line key={`${row.kind}-${index}`} label={row.title}>
									<Difference value={row.count} />
								</Line>
							))}
							<Line label='Bazada' total>
								{formatNumber(data.movement.base)}
							</Line>

							<div className='h-4' />
							<Line
								label={
									data.must.counted_at ? `Bazada, sanalgan paytda (${formatDateTime(data.must.counted_at)})` : 'Bazada'
								}
							>
								{formatNumber(data.must.base)}
							</Line>
							{data.must.documents.map((document) => (
								<Line key={document.key} label={<DocumentLabel document={document} />}>
									<Difference value={document.here ? document.count : 0} />
								</Line>
							))}
							<Line label="Skladda bo'lishi kerak" total>
								{formatNumber(data.must.total)}
							</Line>
						</>
					)}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Yopish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
