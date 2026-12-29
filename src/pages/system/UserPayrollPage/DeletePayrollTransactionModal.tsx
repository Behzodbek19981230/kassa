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
import { formatNumber } from '@/lib/number';
import { fmtDateTime, fmtDollar, TYPE_META } from '@/pages/system/UserPayrollPage/utils';
import { useDeletePayrollTransactionMutation } from '@/services/payroll/payroll.queries';
import type { PayrollTransaction } from '@/services/payroll/payroll.types';

interface DeletePayrollTransactionModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: PayrollTransaction;
}

export default function DeletePayrollTransactionModal({ open, setOpen, item }: DeletePayrollTransactionModalProps) {
	const { notify } = useNotification();
	const deleteMutation = useDeletePayrollTransactionMutation();
	const check = item.stock_check;
	const typeLabel = TYPE_META[item.transaction_type]?.label ?? item.transaction_type;

	const handleDelete = async () => {
		try {
			const deleted = await deleteMutation.mutateAsync(item.id);
			const firmLoss = deleted?.stock_check?.firm_loss;
			notify({
				title: `${typeLabel} o'chirildi`,
				text: firmLoss ? `${fmtDollar(firmLoss)} firma zarariga o'tdi` : undefined,
			});
			setOpen(false);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "O'chirishda xatolik yuz berdi") });
		}
	};

	return (
		<Modal open={open} onOpenChange={(next) => !deleteMutation.isPending && setOpen(next)}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>O'chirishni tasdiqlang</ModalTitle>
				</ModalHeader>
				<ModalBody className='space-y-1'>
					<p>
						{fmtDateTime(item.transaction_time)} dagi <b>{typeLabel}</b> amalini
						{Number(item.all_summa_dollar) ? ` (${fmtDollar(item.all_summa_dollar)})` : ''} o'chirmoqchimisiz?
					</p>
					<p>Oylik hisobi qayta hisoblanadi.</p>
					{check && (
						<p>
							Bu jarima № {check.number} sklad tekshiruvidan ({check.model}): kamomad {formatNumber(check.share_count)}{' '}
							ta, jami {fmtDollar(check.share_amount)}. Hamma oydagi qismi birga o'chadi va shu summa firma zarariga
							o'tadi. Bazadagi son va kassa o'zgarmaydi.
						</p>
					)}
				</ModalBody>
				<ModalFooter>
					<Button variant='white' onClick={() => setOpen(false)} disabled={deleteMutation.isPending}>
						Bekor qilish
					</Button>
					<Button variant='danger' onClick={handleDelete} loading={deleteMutation.isPending}>
						O'chirish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
