import { useState } from 'react';
import { FaCheck, FaUndo } from 'react-icons/fa';
import {
	Button,
	FormField,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Textarea,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { useConfirmWarehouseTransferMutation } from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type { WarehouseTransfer } from '@/services/warehouse-transfer/warehouse-transfer.types';

interface ConfirmTransferModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	transfer: WarehouseTransfer;
	onConfirmed: () => void;
}

/** Confirms a transfer that is still in progress, or takes the confirmation back from a confirmed one. */
export default function ConfirmTransferModal({ open, setOpen, transfer, onConfirmed }: ConfirmTransferModalProps) {
	const { notify } = useNotification();
	const [note, setNote] = useState('');
	// Fixed when the modal opens, so the text doesn't flip while the refreshed transfer arrives.
	const [undo] = useState(Boolean(transfer.is_confirmed));
	const confirmMutation = useConfirmWarehouseTransferMutation();

	async function handleConfirm() {
		try {
			await confirmMutation.mutateAsync({
				id: transfer.id,
				payload: { is_confirmed: !undo, confirmation_note: note.trim() },
			});
			notify({ title: undo ? 'Tasdiq qaytarildi' : 'Tasdiqlandi' });
			onConfirmed();
		} catch (err) {
			notify({
				title: 'Xatolik',
				text: getApiErrorMessage(err, undo ? 'Tasdiqni qaytarishda xatolik yuz berdi' : 'Tasdiqlashda xatolik yuz berdi'),
			});
		}
	}

	const from = <span className='font-semibold'>{transfer.from_type_sklad_detail?.name}</span>;
	const to = <span className='font-semibold'>{transfer.to_type_sklad_detail?.name}</span>;

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>
						№{transfer.id} {undo ? 'transfer tasdig‘i qaytarilsinmi?' : 'transfer tasdiqlansinmi?'}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-3 text-xs text-ca-heading'>
						{from} → {to}.{' '}
						{undo ? (
							<>Tovarlar {to} qoldig'idan ayiriladi va transfer yana Jarayonda holatiga o'tadi.</>
						) : (
							<>Tasdiqlangach, tovarlar {to} qoldig'iga qo'shiladi.</>
						)}
					</p>
					<FormField label='Izoh' htmlFor='transfer-confirm-note' horizontal={false} className='mb-0'>
						<Textarea id='transfer-confirm-note' rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
					</FormField>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button
						type='button'
						variant={undo ? 'warning' : 'success'}
						loading={confirmMutation.isPending}
						onClick={handleConfirm}
					>
						{undo ? <FaUndo className='mr-1.5' /> : <FaCheck className='mr-1.5' />}
						{undo ? 'Tasdiqni qaytarish' : 'Tasdiqlash'}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
