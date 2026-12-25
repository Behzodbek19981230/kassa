import { FaTrash } from 'react-icons/fa';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import {
	useDeleteWarehouseTransferMutation,
	useWarehouseTransferQuery,
} from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type { WarehouseTransfer, WarehouseTransferItemDetail } from '@/services/warehouse-transfer/warehouse-transfer.types';

interface DeleteTransferModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	transfer: WarehouseTransfer;
	onDeleted: () => void;
}

interface StockChange {
	warehouseId: number;
	label: string;
	quantity: number;
	count?: number;
}

/** One line per product: the same product may be in several items of the transfer. */
function stockChanges(items: WarehouseTransferItemDetail[], side: 'source' | 'target'): StockChange[] {
	const changes = new Map<number, StockChange>();
	for (const item of items) {
		const warehouseId = item[`${side}_warehouse`];
		const snapshot = item[`${side}_snapshot`];
		const count = item[`${side}_warehouse_detail`]?.count;
		const change = changes.get(warehouseId) ?? {
			warehouseId,
			label: `${snapshot.brand_name} ${snapshot.product_category_name}, ${formatNumber(snapshot.size)} / ${snapshot.type_name}`,
			quantity: 0,
			count: count == null ? undefined : Number(count),
		};
		change.quantity += Number(item[`${side}_quantity`]);
		changes.set(warehouseId, change);
	}
	return [...changes.values()];
}

function StockChangeTable({ rows, sign }: { rows: StockChange[]; sign: 1 | -1 }) {
	return (
		<div className='overflow-x-auto rounded-[3px] border border-ca-border'>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Tovar</TableHead>
						<TableHead className='text-right'>{sign > 0 ? 'Qaytadi' : 'Ayiriladi'}</TableHead>
						<TableHead className='text-right'>Qoldiq</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.warehouseId}>
							<TableCell>{row.label}</TableCell>
							<TableCell
								className={`text-right font-semibold whitespace-nowrap ${sign > 0 ? 'text-ca-green' : 'text-ca-red'}`}
							>
								{sign > 0 ? '+' : '−'}
								{formatNumber(row.quantity)}
							</TableCell>
							<TableCell className='text-right whitespace-nowrap'>
								{row.count === undefined
									? '–'
									: `${formatNumber(row.count)} → ${formatNumber(row.count + sign * row.quantity)}`}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

export default function DeleteTransferModal({ open, setOpen, transfer, onDeleted }: DeleteTransferModalProps) {
	const { notify } = useNotification();
	const deleteMutation = useDeleteWarehouseTransferMutation();
	// The list row has no items; the stock shown here must be current too.
	const { data, isError, error } = useWarehouseTransferQuery(transfer.id);
	const isConfirmed = data?.is_confirmed ?? transfer.is_confirmed;
	const targetChanges = isConfirmed && data ? stockChanges(data.items, 'target') : [];
	const fromName = transfer.from_type_sklad_detail?.name;
	const toName = transfer.to_type_sklad_detail?.name;

	async function handleDelete() {
		try {
			await deleteMutation.mutateAsync(transfer.id);
			notify({ title: "Transfer o'chirildi" });
			onDeleted();
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "O'chirishda xatolik yuz berdi") });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>№{transfer.id} transfer o'chirilsinmi?</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<p className='mb-3 text-ca-heading'>
						{fromName} → {toName}, {isConfirmed ? 'tasdiqlangan' : 'hali tasdiqlanmagan'}. Tovarlar {fromName} qoldig'iga
						qaytadi:
					</p>
					{data ? (
						<>
							<StockChangeTable rows={stockChanges(data.items, 'source')} sign={1} />
							{isConfirmed && (
								<>
									<p className='my-3 text-ca-heading'>{toName} qoldig'idan ayiriladi:</p>
									<StockChangeTable rows={targetChanges} sign={-1} />
									{targetChanges.some((row) => row.count !== undefined && row.count < row.quantity) && (
										<p className='mt-2 text-ca-red'>
											{toName} qoldig'ida qaytarish uchun tovar yetarli emas, transfer o'chirilmasligi mumkin.
										</p>
									)}
								</>
							)}
						</>
					) : isError ? (
						<p className='text-ca-red'>{getApiErrorMessage(error, "Tovarlarni yuklab bo'lmadi")}</p>
					) : (
						<p>Yuklanmoqda...</p>
					)}
					{Boolean(transfer.employees?.length) && (
						<p className='mt-3'>Biriktirilgan hodimlarning botidagi rasm ham o'chadi.</p>
					)}
					<p className='mt-3'>O'chirilgan transferni tiklab bo'lmaydi.</p>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button type='button' variant='danger' loading={deleteMutation.isPending} disabled={!data} onClick={handleDelete}>
						<FaTrash className='mr-1.5' /> O'chirish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
