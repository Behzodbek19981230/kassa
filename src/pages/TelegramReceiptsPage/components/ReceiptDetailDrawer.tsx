import * as Dialog from '@radix-ui/react-dialog';
import { FaExclamationTriangle, FaEye, FaRedo, FaTimes, FaTrash } from 'react-icons/fa';
import { Button, Skeleton } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { ReceiptBubble } from '@/pages/TelegramReceiptsPage/components/ReceiptPreview';
import { ReceiptStatusText } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import { useTelegramReceiptDetailQuery } from '@/services/telegram-receipt/telegram-receipt.queries';
import { RECEIPT_TYPE_SHORT_LABELS, type TelegramReceiptRow } from '@/services/telegram-receipt/telegram-receipt.types';

interface ReceiptDetailDrawerProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	row: TelegramReceiptRow;
	onResend: (row: TelegramReceiptRow) => void;
	onDelete: (row: TelegramReceiptRow) => void;
}

/** One receipt from the right edge: its image, its state and its send history. */
export default function ReceiptDetailDrawer({ open, setOpen, row, onResend, onDelete }: ReceiptDetailDrawerProps) {
	const { data, isLoading, isError, error } = useTelegramReceiptDetailQuery({
		receipt_type: row.receipt_type,
		object_id: row.object_id,
	});
	const receipt = data ?? row;
	const canResend = receipt.status !== 'not_connected' && receipt.status !== 'queued';

	return (
		<Dialog.Root open={open} onOpenChange={setOpen}>
			<Dialog.Portal>
				<Dialog.Overlay className='fixed inset-0 z-[1050] bg-black/50 data-[state=open]:animate-[fadeIn_0.15s_ease-out]' />
				<Dialog.Content className='fixed inset-y-0 right-0 z-[1051] flex w-full max-w-[640px] flex-col bg-ca-silver-light shadow-[0_5px_15px_rgba(0,0,0,0.3)] focus:outline-none'>
					<div className='flex items-center gap-2 bg-ca-primary px-[15px] py-3 text-white'>
						<Dialog.Title className='flex flex-1 items-center gap-2 text-sm font-medium'>
							<FaEye /> {RECEIPT_TYPE_SHORT_LABELS[receipt.receipt_type]} № {receipt.number}
						</Dialog.Title>
						<Dialog.Close className='opacity-80 hover:opacity-100' aria-label='Yopish'>
							<FaTimes />
						</Dialog.Close>
					</div>

					<div className='flex-1 overflow-y-auto p-[15px] text-xs text-ca-text'>
						<div className='mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4'>
							<Field label='Mijoz' value={receipt.client_name} />
							<Field label='Holati' value={<ReceiptStatusText status={receipt.status} error={receipt.error} />} />
							<Field label='Yuborilgan vaqt' value={formatDateTime(receipt.sent_at, '—')} />
							<Field label='Urinish' value={receipt.attempts} />
						</div>

						<p className='mb-2 font-semibold text-ca-heading'>Chek rasmi (namuna)</p>
						{isLoading ? (
							<Skeleton className='h-72 w-full' />
						) : isError ? (
							<div className='flex items-center gap-2 py-4 text-ca-red'>
								<FaExclamationTriangle /> {getApiErrorMessage(error, "Chekni yuklab bo'lmadi")}
							</div>
						) : data?.image_url ? (
							<ReceiptBubble imageUrl={data.image_url} />
						) : (
							<p className='py-4'>Chek rasmi yo'q</p>
						)}

						<p className='mt-5 mb-2 font-semibold text-ca-heading'>Yuborish tarixi</p>
						{data?.history?.length ? (
							<div className='divide-y divide-ca-border'>
								{data.history.map((event, index) => (
									<div key={index} className='flex gap-6 py-2'>
										<span className='shrink-0 text-ca-heading'>{formatDateTime(event.at)}</span>
										<span className={cn(event.is_error && 'text-ca-red')}>{event.text}</span>
									</div>
								))}
							</div>
						) : (
							!isLoading && <p>Hali yuborilmagan</p>
						)}
					</div>

					<div className='flex justify-end gap-2 border-t border-ca-border px-[15px] py-[14px]'>
						{receipt.can_delete && (
							<Button type='button' variant='danger' onClick={() => onDelete(receipt)}>
								<FaTrash className='mr-1.5' /> Telegramdan o'chirish
							</Button>
						)}
						{canResend && (
							<Button type='button' variant='primary' onClick={() => onResend(receipt)}>
								<FaRedo className='mr-1.5' /> {receipt.status === 'not_sent' ? 'Yuborish' : 'Qayta yuborish'}
							</Button>
						)}
					</div>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<div>
			<p className='mb-0.5'>{label}</p>
			<div className='font-semibold text-ca-heading'>{value}</div>
		</div>
	);
}
