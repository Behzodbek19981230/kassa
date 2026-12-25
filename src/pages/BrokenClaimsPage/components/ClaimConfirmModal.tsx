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
import { useBrokenClaimActionMutation } from '@/services/broken-claim/broken-claim.queries';

const TEXTS = {
	taken: {
		title: 'mijoz olib ketdimi?',
		body: "Ariza yakunlanadi, keyin holatini o'zgartirib bo'lmaydi. Botga xabar bormaydi.",
		submit: 'Ha, olib ketdi',
		done: 'yakunlandi',
	},
	reopen: {
		title: '"Yangi"ga qaytarilsinmi?',
		body: "Ariza qaytadan ko'rib chiqiladi. Yuborilgan javob 48 soat ichida bo'lsa, mijoz chatidan ham o'chadi.",
		submit: 'Ha, qaytarish',
		done: '"Yangi"ga qaytarildi',
	},
};

interface ClaimConfirmModalProps {
	action: keyof typeof TEXTS;
	claim: { id: number; number: number; client_name: string };
	onClose: () => void;
}

/** Asks before an action that takes no message: the client took the goods, or the claim is reopened. */
export default function ClaimConfirmModal({ action, claim, onClose }: ClaimConfirmModalProps) {
	const { notify } = useNotification();
	const mutation = useBrokenClaimActionMutation();
	const texts = TEXTS[action];

	async function handleConfirm() {
		try {
			await mutation.mutateAsync({ action, id: claim.id });
			notify({ title: `Ariza #${claim.number} ${texts.done}` });
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Amalni bajarib bo'lmadi") });
		}
		onClose();
	}

	return (
		<Modal open onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
			<ModalContent className='max-w-[460px]'>
				<ModalHeader>
					<ModalTitle>
						Ariza #{claim.number}: {texts.title}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-1 font-semibold text-ca-heading'>{claim.client_name}</p>
					<p>{texts.body}</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' disabled={mutation.isPending} onClick={onClose}>
						Bekor qilish
					</Button>
					<Button type='button' variant='theme' loading={mutation.isPending} onClick={handleConfirm}>
						{texts.submit}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
