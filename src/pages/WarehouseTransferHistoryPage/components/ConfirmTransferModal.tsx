import { useState } from 'react';
import { FaCheck } from 'react-icons/fa';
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

export default function ConfirmTransferModal({ open, setOpen, transfer, onConfirmed }: ConfirmTransferModalProps) {
	const { notify } = useNotification();
	const [note, setNote] = useState('');
	const confirmMutation = useConfirmWarehouseTransferMutation();

	async function handleConfirm() {
		try {
			await confirmMutation.mutateAsync({
				id: transfer.id,
				payload: { is_confirmed: true, confirmation_note: note.trim() },
			});
			notify({ title: `№${transfer.id} transfer bajarildi` });
			onConfirmed();
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, 'Tasdiqlashda xatolik yuz berdi') });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>№{transfer.id} transfer tasdiqlansinmi?</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-3 text-xs text-ca-heading'>
						<span className='font-semibold'>{transfer.from_type_sklad_detail?.name}</span>dan yig'ilgan{' '}
						{transfer.items_count} xil tovar{' '}
						<span className='font-semibold'>{transfer.to_type_sklad_detail?.name}</span> qoldig'iga qo'shiladi.
					</p>
					<FormField label='Tasdiqlash izohi' htmlFor='transfer-confirm-note' horizontal={false} className='mb-0'>
						<Textarea id='transfer-confirm-note' rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
					</FormField>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='success' loading={confirmMutation.isPending} onClick={handleConfirm}>
						<FaCheck className='mr-1.5' /> Tasdiqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
