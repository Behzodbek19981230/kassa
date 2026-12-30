import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { FaEye, FaPaperPlane, FaRedo, FaTimes, FaTrash } from 'react-icons/fa';
import { Button } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import ReceiptPreview from '@/pages/TelegramReceiptsPage/components/ReceiptPreview';
import { ReceiptStateText, sendActionLabel } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useTelegramReceiptDetailQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	receiptLabel,
	toReceiptRef,
	type TelegramReceiptHistoryEvent,
	type TelegramReceiptRow,
} from '@/services/telegram-receipt/telegram-receipt.types';

const ERROR_EVENTS: TelegramReceiptHistoryEvent[] = ['failed', 'delete_failed'];

interface ReceiptDetailDrawerProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	row: TelegramReceiptRow;
	onResend: (row: TelegramReceiptRow) => void;
	onDelete: (row: TelegramReceiptRow) => void;
}

/** One receipt from the right edge: its state, its image and its send history. */
export default function ReceiptDetailDrawer({ open, setOpen, row, onResend, onDelete }: ReceiptDetailDrawerProps) {
	const ref = toReceiptRef(row);
	const { data, isLoading } = useTelegramReceiptDetailQuery(ref);
	const receipt = data ?? row;

	return (
		<Dialog.Root open={open} onOpenChange={setOpen}>
			<Dialog.Portal>
				<Dialog.Overlay className='fixed inset-0 z-[1050] bg-black/50 data-[state=open]:animate-[fadeIn_0.15s_ease-out]' />
				<Dialog.Content className='fixed inset-y-0 right-0 z-[1051] flex w-full max-w-[640px] flex-col bg-ca-silver-light shadow-[0_5px_15px_rgba(0,0,0,0.3)] focus:outline-none'>
					<div className='flex items-center gap-2 bg-ca-primary px-[15px] py-3 text-white'>
						<Dialog.Title className='flex flex-1 items-center gap-2 text-sm font-medium'>
							<FaEye /> {receiptLabel(receipt)}
						</Dialog.Title>
						<Dialog.Close className='opacity-80 hover:opacity-100' aria-label='Yopish'>
							<FaTimes />
						</Dialog.Close>
					</div>

					<div className='flex-1 overflow-y-auto p-[15px] text-xs text-ca-text'>
						<div className='mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4'>
							<Field label='Mijoz' value={receipt.client_name} />
							<Field label='Holati' value={<ReceiptStateText row={receipt} />} />
							<Field label='Yuborilgan vaqt' value={formatDateTime(receipt.sent_at, '—')} />
							<Field label='Urinish' value={receipt.attempts} />
						</div>
						{receipt.can_delete && receipt.delete_until && (
							<p className='mb-4'>O'chirish mumkin: {formatDateTime(receipt.delete_until)} gacha</p>
						)}

						<p className='mb-2 font-semibold text-ca-heading'>Chek rasmi (namuna)</p>
						<ReceiptPreview receipt={ref} withCaption={false} />

						<p className='mt-5 mb-2 font-semibold text-ca-heading'>Yuborish tarixi</p>
						{data?.history?.length ? (
							<div className='divide-y divide-ca-border'>
								{data.history.map((item, index) => (
									<div key={index} className='flex gap-6 py-2'>
										<span className='shrink-0 text-ca-heading'>{formatDateTime(item.datetime)}</span>
										<span className={cn('flex-1', ERROR_EVENTS.includes(item.event) && 'text-[#f87171]')}>
											{item.text}
										</span>
										{item.user && <span className='shrink-0'>{item.user}</span>}
									</div>
								))}
							</div>
						) : (
							<p>{isLoading ? 'Yuklanmoqda...' : 'Hali yuborilmagan'}</p>
						)}
					</div>

					<div className='flex justify-end gap-2 border-t border-ca-border px-[15px] py-[14px]'>
						{receipt.can_delete && (
							<Button type='button' variant='danger' onClick={() => onDelete(receipt)}>
								<FaTrash className='mr-1.5' /> Telegramdan o'chirish
							</Button>
						)}
						{receipt.can_send && (
							<Button type='button' variant='primary' onClick={() => onResend(receipt)}>
								{receipt.state === 'waiting' ? <FaPaperPlane className='mr-1.5' /> : <FaRedo className='mr-1.5' />}
								{sendActionLabel(receipt.state)}
							</Button>
						)}
					</div>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}

function Field({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div>
			<p className='mb-0.5'>{label}</p>
			<div className='font-semibold text-ca-heading'>{value}</div>
		</div>
	);
}
