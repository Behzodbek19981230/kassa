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
import { cn } from '@/lib/utils';
import {
	useMarkTypeSkladReadyMutation,
	useReopenTypeSkladMutation,
} from '@/services/order-account-history/order-account-history.queries';
import type { OrderTypeSkladStatusPart } from '@/services/order-account-history/order-account-history.types';

interface TypeSkladReadyModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	orderId: number;
	parts: OrderTypeSkladStatusPart[];
	/** Names of the employees each part is assigned to. */
	skladEmployees?: string[];
	shopEmployees?: string[];
}

/** Marks the order ready per TypeSklad ("Sklad", "Do'kon", ...), each one separately, or moves a ready one back. */
export default function TypeSkladReadyModal({
	open,
	setOpen,
	orderId,
	parts,
	skladEmployees = [],
	shopEmployees = [],
}: TypeSkladReadyModalProps) {
	const { notify } = useNotification();
	const readyMutation = useMarkTypeSkladReadyMutation();
	const reopenMutation = useReopenTypeSkladMutation();

	async function handleAction(mutation: typeof readyMutation | typeof reopenMutation, part: OrderTypeSkladStatusPart) {
		try {
			await mutation.mutateAsync({ orderId, part });
		} catch (err) {
			notify({ title: getApiErrorMessage(err, 'Xatolik yuz berdi') });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Tayyorlanganini tasdiqlash</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<div className='flex flex-col gap-2'>
						{parts.map((part) => {
							const isPending = [readyMutation, reopenMutation].some(
								(m) =>
									m.isPending &&
									m.variables?.orderId === orderId &&
									m.variables?.part.type_sklad === part.type_sklad,
							);
							const employeeNames = part.is_sklad ? skladEmployees : shopEmployees;
							return (
								<div
									key={part.type_sklad}
									className='flex items-center justify-between gap-3 rounded-[3px] bg-ca-silver px-3 py-2'
								>
									<div className='text-xs'>
										<span className='font-semibold text-ca-heading'>{part.type_sklad_name}: </span>
										<span className={cn('font-semibold', part.color === 'green' ? 'text-ca-green' : 'text-ca-red')}>
											{part.text}
										</span>
										{employeeNames.length > 0 && (
											<div className='mt-0.5'>Hodim: {employeeNames.join(', ')}</div>
										)}
									</div>
									{part.can_mark_ready && (
										<Button
											type='button'
											variant='success'
											size='sm'
											disabled={isPending}
											onClick={() => handleAction(readyMutation, part)}
										>
											{isPending ? 'Saqlanmoqda...' : 'Tayyorlandi'}
										</Button>
									)}
									{part.needs_employee && !part.can_mark_ready && (
										<span className='text-xs font-semibold text-ca-orange'>Avval hodim biriktiring</span>
									)}
									{part.can_reopen && (
										<Button
											type='button'
											variant='warning'
											size='sm'
											disabled={isPending}
											onClick={() => handleAction(reopenMutation, part)}
										>
											{isPending ? 'Saqlanmoqda...' : 'Jarayonga qaytarish'}
										</Button>
									)}
								</div>
							);
						})}
					</div>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Yopish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
