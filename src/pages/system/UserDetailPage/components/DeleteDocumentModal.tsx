import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { useDeleteUserDocumentMutation } from '@/services/user-document/user-document.queries';
import type { UserDocument } from '@/services/user-document/user-document.types';

interface DeleteDocumentModalProps {
	item: UserDocument;
	onClose: () => void;
	onDeleted: () => void;
}

export default function DeleteDocumentModal({ item, onClose, onDeleted }: DeleteDocumentModalProps) {
	const { notify } = useNotification();
	const deleteMutation = useDeleteUserDocumentMutation();

	const handleDelete = async () => {
		try {
			await deleteMutation.mutateAsync(item.id);
			notify({ title: "Hujjat o'chirildi" });
			onDeleted();
			onClose();
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "O'chirishda xatolik yuz berdi") });
		}
	};

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle>O'chirishni tasdiqlang</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p>"{item.name}" hujjatini o'chirmoqchimisiz? Fayl ham butunlay o'chadi.</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Bekor qilish
					</Button>
					<Button type='button' variant='danger' onClick={handleDelete} loading={deleteMutation.isPending}>
						O'chirish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
