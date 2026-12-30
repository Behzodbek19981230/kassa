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
import { useConfirmVozvratOrderMutation } from '@/services/vozvrat/vozvrat.queries';

interface ConfirmVozvratOrderModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	id: number;
}

export default function ConfirmVozvratOrderModal({ open, setOpen, id }: ConfirmVozvratOrderModalProps) {
	const { notify } = useNotification();
	const confirmMutation = useConfirmVozvratOrderMutation();

	async function handleConfirm() {
		try {
			await confirmMutation.mutateAsync(id);
			notify({ title: 'Vozvrat tasdiqlandi' });
			setOpen(false);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, 'Xatolik yuz berdi') });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Vozvratni tasdiqlash</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p>Bu vozvratni tasdiqlaysizmi? Tasdiqlangandan keyin uni bekor qilib bo'lmaydi.</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='success' onClick={handleConfirm} loading={confirmMutation.isPending}>
						Tasdiqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
