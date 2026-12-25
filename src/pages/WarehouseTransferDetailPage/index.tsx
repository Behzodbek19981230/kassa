import { useState } from 'react';
import { formatDateTime } from '@/lib/date';
import { FaArrowLeft, FaCheck, FaDownload, FaEdit, FaExclamationTriangle, FaTrash, FaUndo } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import {
	Badge,
	Button,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import ColumnVisibilityMenu from '@/components/ColumnVisibilityMenu';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { useCurrentCompany } from '@/lib/company';
import { formatNumber } from '@/lib/number';
import { type ColumnVisibilityDef, useColumnVisibility } from '@/lib/useColumnVisibility';
import { warehouseTransferService } from '@/services/warehouse-transfer/warehouse-transfer.service';
import { useWarehouseTransferQuery } from '@/services/warehouse-transfer/warehouse-transfer.queries';
import DeleteTransferModal from '@/pages/WarehouseTransferDetailPage/components/DeleteTransferModal';
import ConfirmTransferModal from '@/pages/WarehouseTransferHistoryPage/components/ConfirmTransferModal';
import type { WarehouseTransferUserDetail } from '@/services/warehouse-transfer/warehouse-transfer.types';

import { getApiErrorMessageAsync } from '@/lib/errors';

const MODE_LABEL: Record<string, string> = {
	same: "O'z holicha",
	spread: 'Yoyib',
};

const userLabel = (u?: WarehouseTransferUserDetail | null) =>
	u ? `${u.last_name} ${u.first_name}`.trim() || u.username : '';

const COLUMNS: ColumnVisibilityDef[] = [
	{ id: 'index', label: '#', hideable: false },
	{ id: 'mode', label: 'Usul' },
	{ id: 'source', label: 'Transfer qilingan tovar' },
	{ id: 'source_quantity', label: 'Miqdor (transfer)' },
	{ id: 'target', label: 'Qabul qilingan tovar' },
	{ id: 'target_quantity', label: 'Miqdor (qabul)' },
];

export default function WarehouseTransferDetailPage() {
	const navigate = useNavigate();
	const { id } = useParams();
	const transferId = id ? Number(id) : undefined;
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const cols = useColumnVisibility('warehouse-transfer-detail', COLUMNS);

	const { data, isLoading, isError } = useWarehouseTransferQuery(transferId);
	const [printing, setPrinting] = useState<'staff' | 'admin' | null>(null);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);

	// Staff: only the products to prepare; admin: the whole transfer.
	async function handlePrint(kind: 'staff' | 'admin') {
		if (!transferId) return;
		const tab = openPendingTab();
		setPrinting(kind);
		try {
			const blob =
				kind === 'staff'
					? await warehouseTransferService.printDispatchList(transferId)
					: await warehouseTransferService.print(transferId);
			loadBlobIntoTab(blob, tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
		} finally {
			setPrinting(null);
		}
	}

	if (isLoading) {
		return <div className='p-5 text-center text-ca-text'>Yuklanmoqda...</div>;
	}

	if (isError || !data) {
		return (
			<div className='flex items-center justify-center gap-2 p-5 text-ca-red'>
				<FaExclamationTriangle /> Transfer topilmadi
			</div>
		);
	}

	return (
		<>
			<div className='mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] bg-ca-theme px-4 py-3 text-white'>
				<h4 className='text-sm font-normal'>
					#{data.id} transfer:{' '}
					<span className='font-semibold'>
						{data.from_type_sklad_detail?.name} → {data.to_type_sklad_detail?.name}
					</span>
				</h4>
				<div className='flex flex-wrap items-center gap-2'>
					<Button type='button' variant='info' size='sm' onClick={() => navigate(-1)}>
						<FaArrowLeft className='mr-1.5' /> Orqaga qaytish
					</Button>
					{canWrite && data.can_confirm && (
						<Button
							type='button'
							variant='white'
							size='sm'
							onClick={() => setConfirmOpen(true)}
						>
							{data.is_confirmed ? <FaUndo className='mr-1.5' /> : <FaCheck className='mr-1.5' />}
							{data.is_confirmed ? 'Tasdiqni qaytarish' : 'Tasdiqlash'}
						</Button>
					)}
					{canWrite && data.can_edit && (
						<>
							<Button
								type='button'
								variant='info'
								size='sm'
								onClick={() => navigate(`/warehouse-transfer/${data.id}/edit`)}
							>
								<FaEdit className='mr-1.5' /> O'zgartirish
							</Button>
							<Button type='button' variant='danger' size='sm' onClick={() => setDeleteOpen(true)}>
								<FaTrash className='mr-1.5' /> O'chirish
							</Button>
						</>
					)}
					<Button
						type='button'
						variant='success'
						size='sm'
						disabled={printing !== null}
						onClick={() => handlePrint('staff')}
					>
						<FaDownload className='mr-1.5' /> {printing === 'staff' ? 'Yuklanmoqda...' : 'Hodim uchun chop qilish'}
					</Button>
					<Button
						type='button'
						variant='warning'
						size='sm'
						disabled={printing !== null}
						onClick={() => handlePrint('admin')}
					>
						<FaDownload className='mr-1.5' /> {printing === 'admin' ? 'Yuklanmoqda...' : 'Admin uchun chop qilish'}
					</Button>
				</div>
			</div>

			<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5 shadow-sm'>
				<h4 className='mb-4 text-sm font-semibold text-ca-heading'>Hisobot</h4>

				<div className='-mx-2.5 flex flex-wrap gap-y-3 text-xs'>
					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-orange'>Sana:</span>{' '}
						<span className='font-bold text-ca-orange'>
							{formatDateTime(data.created_time)}
						</span>
					</div>
					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-heading'>Holati:</span>{' '}
						<Badge variant={data.is_confirmed ? 'success' : 'warning'}>
							{data.is_confirmed ? 'Bajarildi' : 'Jarayonda'}
						</Badge>
					</div>

					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-orange'>Qayerdan:</span>{' '}
						<span className='font-bold text-ca-orange'>{data.from_type_sklad_detail?.name}</span>
					</div>
					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-heading'>Qayerga:</span>{' '}
						<span className='font-bold text-ca-heading'>{data.to_type_sklad_detail?.name}</span>
					</div>

					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-orange'>Tovarlar soni:</span>{' '}
						<span className='font-bold text-ca-orange'>{data.items_count}</span>
					</div>
					<div className='w-full px-2.5 sm:w-1/2'>
						<span className='font-semibold text-ca-heading'>Kim yaratgan:</span>{' '}
						<span className='font-bold text-ca-heading'>
							{userLabel(data.created_by_detail)}
						</span>
					</div>

					<div className='w-full px-2.5'>
						<span className='font-semibold text-ca-orange'>Kim tasdiqlagan:</span>{' '}
						<span className='font-bold text-ca-heading'>
							{data.is_confirmed
								? [userLabel(data.confirmed_by_detail), formatDateTime(data.confirmed_at)].filter(Boolean).join(', ')
								: 'Sklad manager hali tasdiqlamagan'}
						</span>
					</div>

					{data.confirmation_note && (
						<div className='w-full px-2.5'>
							<span className='font-semibold text-ca-orange'>Tasdiqlash izohi:</span>{' '}
							<span className='font-bold text-ca-heading'>{data.confirmation_note}</span>
						</div>
					)}

					{data.note && (
						<div className='w-full px-2.5'>
							<span className='font-semibold text-ca-orange'>Izoh:</span>{' '}
							<span className='font-bold text-ca-heading'>{data.note}</span>
						</div>
					)}
				</div>
			</div>

			<ColumnVisibilityMenu state={cols} />

			<div className='overflow-x-auto rounded-[3px] bg-ca-silver-light shadow-sm'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className='bg-ca-theme text-white'>#</TableHead>
							{cols.isVisible('mode') && <TableHead className='bg-ca-theme text-white'>Usul</TableHead>}
							{cols.isVisible('source') && <TableHead className='bg-ca-theme text-white'>Transfer qilingan tovar</TableHead>}
							{cols.isVisible('source_quantity') && <TableHead className='bg-ca-theme text-white'>Miqdor</TableHead>}
							{cols.isVisible('target') && <TableHead className='bg-ca-theme text-white'>Qabul qilingan tovar</TableHead>}
							{cols.isVisible('target_quantity') && <TableHead className='bg-ca-theme text-white'>Miqdor</TableHead>}
						</TableRow>
					</TableHeader>
					<TableBody>
						{data.items.length === 0 ? (
							<TableRow>
								<TableCell colSpan={cols.visibleCount} className='text-center text-ca-text'>
									Mahsulotlar topilmadi
								</TableCell>
							</TableRow>
						) : (
							data.items.map((item, index) => {
								const source = item.source_snapshot;
								const target = item.target_snapshot;
								return (
									<TableRow key={item.id}>
										<TableCell>{index + 1}</TableCell>
										{cols.isVisible('mode') && <TableCell>{MODE_LABEL[item.mode] ?? item.mode}</TableCell>}
										{cols.isVisible('source') && (
											<TableCell className='font-semibold text-ca-red'>
												{source.type_sklad_name} / {source.brand_name} /{' '}
												{source.product_category_name} / {formatNumber(source.size)} /{' '}
												{source.type_name}
											</TableCell>
										)}
										{cols.isVisible('source_quantity') && (
											<TableCell className='font-semibold text-ca-red'>
												-{formatNumber(item.source_quantity)}
											</TableCell>
										)}
										{cols.isVisible('target') && (
											<TableCell className='font-semibold text-ca-green'>
												{target.type_sklad_name} / {target.brand_name} /{' '}
												{target.product_category_name} / {formatNumber(target.size)} /{' '}
												{target.type_name}
											</TableCell>
										)}
										{cols.isVisible('target_quantity') && (
											<TableCell className='font-semibold text-ca-green'>
												+{formatNumber(item.target_quantity)}
											</TableCell>
										)}
									</TableRow>
								);
							})
						)}
					</TableBody>
				</Table>
			</div>

			{deleteOpen && (
				<DeleteTransferModal
					open
					setOpen={setDeleteOpen}
					transfer={data}
					onDeleted={() => navigate('/warehouse-transfer/history', { replace: true })}
				/>
			)}

			{confirmOpen && (
				<ConfirmTransferModal
					open
					setOpen={setConfirmOpen}
					transfer={data}
					onConfirmed={() => setConfirmOpen(false)}
				/>
			)}
		</>
	);
}
