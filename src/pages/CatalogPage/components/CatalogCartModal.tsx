import { useState } from 'react';
import { FaMinus, FaPlus, FaShoppingCart, FaTrash } from 'react-icons/fa';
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
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import ClearCartConfirmModal from '@/pages/PlaceOrderPage/components/ClearCartConfirmModal';
import { useDeleteOrderCartMutation, useUpdateOrderCartCountMutation } from '@/services/order-cart/order-cart.queries';
import type { OrderCartItem } from '@/services/order-cart/order-cart.types';
import { cartItemSkladName } from '@/services/order-cart/order-cart.utils';

const HEADERS = ['#', 'Joy', 'Model', 'Nomi', "O'lcham", 'Tip', "Narxi ($ / so'm)", 'Soni', "Umum. narxi ($ / so'm)", ''];

interface CatalogCartModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	clientId: number | null;
	clientName?: string;
	items: OrderCartItem[];
	isLoading: boolean;
	totalCount: number;
	totalSum: number;
	/** Lines the last sale attempt refused as below the worker price. */
	belowPriceIds: number[];
	onConfirm: () => void;
}

export default function CatalogCartModal({
	open,
	setOpen,
	clientId,
	clientName,
	items,
	isLoading,
	totalCount,
	totalSum,
	belowPriceIds,
	onConfirm,
}: CatalogCartModalProps) {
	const { notify } = useNotification();
	const { companyId, canWrite, exchangeRate } = useCurrentCompany();
	const rate = Number(exchangeRate?.dollar ?? 0);
	const [clearOpen, setClearOpen] = useState(false);

	const countMutation = useUpdateOrderCartCountMutation();
	const deleteMutation = useDeleteOrderCartMutation();
	const isSaving = countMutation.isPending || deleteMutation.isPending;

	function changeCount(item: OrderCartItem, count: number) {
		countMutation.mutate(
			{ id: item.id, count },
			{ onError: (err) => notify({ title: getApiErrorMessage(err, "Sonini o'zgartirishda xatolik yuz berdi") }) },
		);
	}

	function removeItem(item: OrderCartItem) {
		deleteMutation.mutate(item.id, {
			onError: (err) => notify({ title: getApiErrorMessage(err, "O'chirishda xatolik yuz berdi") }),
		});
	}

	const money = (value: number) => (
		<>
			{formatNumber(value, 2)} $
			{rate > 0 && <span className='ml-1 font-normal opacity-70'>({formatNumber(value * rate, 0)})</span>}
		</>
	);

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[1080px]'>
				<ModalHeader>
					<ModalTitle>
						Mijoz buyurtmasi{clientName && <span className='ml-2 font-normal text-ca-text'>{clientName}</span>}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					{items.length === 0 ? (
						<div className='flex flex-col items-center gap-3 py-14 text-sm'>
							<FaShoppingCart className='text-5xl opacity-50' />
							{isLoading
								? 'Yuklanmoqda...'
								: clientId === null
									? 'Avval mijozni tanlang.'
									: "Savat bo'sh. Katalogdan mahsulot tanlang."}
						</div>
					) : (
						<div className='overflow-x-auto'>
							<Table>
								<TableHeader>
									<TableRow>
										{HEADERS.map((label) => (
											<TableHead key={label} className='bg-ca-theme whitespace-nowrap text-white'>
												{label}
											</TableHead>
										))}
									</TableRow>
								</TableHeader>
								<TableBody>
									{items.map((item, index) => (
										<TableRow
											key={item.id}
											className={belowPriceIds.includes(item.id) ? 'bg-ca-danger-bg text-ca-red' : undefined}
										>
											<TableCell>{index + 1}</TableCell>
											<TableCell>{cartItemSkladName(item) ?? '-'}</TableCell>
											<TableCell>{item.warehouse_detail?.brand_name ?? '-'}</TableCell>
											<TableCell className='font-semibold'>
												{item.warehouse_detail?.product_category_name ?? '-'}
											</TableCell>
											<TableCell>{formatNumber(item.warehouse_detail?.size)}</TableCell>
											<TableCell>{item.warehouse_detail?.type_name ?? ''}</TableCell>
											<TableCell className='font-semibold whitespace-nowrap text-ca-green'>
												{money(Number(item.price))}
											</TableCell>
											<TableCell>
												{canWrite ? (
													<div className='inline-flex items-center overflow-hidden rounded-[3px] border border-ca-field-border'>
														<Button
															type='button'
															variant='ghost'
															size='icon'
															className='rounded-none'
															aria-label='Kamaytirish'
															disabled={isSaving || item.count <= 1}
															onClick={() => changeCount(item, item.count - 1)}
														>
															<FaMinus />
														</Button>
														<span className='min-w-12 text-center font-semibold text-ca-heading'>
															{formatNumber(item.count)}
														</span>
														<Button
															type='button'
															variant='ghost'
															size='icon'
															className='rounded-none'
															aria-label="Ko'paytirish"
															disabled={isSaving}
															onClick={() => changeCount(item, item.count + 1)}
														>
															<FaPlus />
														</Button>
													</div>
												) : (
													formatNumber(item.count)
												)}
											</TableCell>
											<TableCell className='font-semibold whitespace-nowrap'>
												{money(Number(item.total_price) || item.count * Number(item.price))}
											</TableCell>
											<TableCell>
												{canWrite && (
													<Button
														type='button'
														variant='danger'
														size='icon'
														aria-label="O'chirish"
														disabled={isSaving}
														onClick={() => removeItem(item)}
													>
														<FaTrash />
													</Button>
												)}
											</TableCell>
										</TableRow>
									))}
									<TableRow>
										<TableCell className='bg-ca-heading text-white dark:bg-ca-header' colSpan={7}>
											Jami
										</TableCell>
										<TableCell className='bg-ca-heading text-center font-semibold text-white dark:bg-ca-header'>
											{formatNumber(totalCount)}
										</TableCell>
										<TableCell
											className='bg-ca-heading font-semibold whitespace-nowrap text-white dark:bg-ca-header'
											colSpan={2}
										>
											{money(totalSum)}
										</TableCell>
									</TableRow>
								</TableBody>
							</Table>
						</div>
					)}
				</ModalBody>
				<ModalFooter>
					<div className='flex gap-2'>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Katalogga qaytish
						</Button>
						{canWrite && (
							<Button
								type='button'
								variant='white'
								disabled={items.length === 0 || isSaving}
								onClick={() => setClearOpen(true)}
							>
								Tozalash
							</Button>
						)}
					</div>
					{canWrite && (
						<Button type='button' variant='danger' disabled={items.length === 0 || isSaving} onClick={onConfirm}>
							Buyurtmani tasdiqlash
						</Button>
					)}
				</ModalFooter>

				{clearOpen && companyId && clientId !== null && (
					<ClearCartConfirmModal open={clearOpen} setOpen={setClearOpen} companyId={companyId} clientId={clientId} />
				)}
			</ModalContent>
		</Modal>
	);
}
