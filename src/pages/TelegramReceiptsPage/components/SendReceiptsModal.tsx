import { useEffect, useMemo, useRef, useState } from 'react';
import { FaExclamationTriangle, FaPaperPlane } from 'react-icons/fa';
import {
	Button,
	Checkbox,
	DatePicker,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Pagination,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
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
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { cn } from '@/lib/utils';
import { todayTashkent } from '@/pages/TwoStageImport/utils';
import ReceiptPreview from '@/pages/TelegramReceiptsPage/components/ReceiptPreview';
import { ReceiptStatusCell } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import {
	useSendTelegramReceiptsMutation,
	useTelegramReceiptListQuery,
} from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_OPTIONS,
	receiptKey,
	type TelegramReceiptBatch,
	type TelegramReceiptRef,
	type TelegramReceiptRow,
	type TelegramReceiptStatus,
	type TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types';

const PAGE_SIZE = 10;

/** Ticked when a page first loads: receipts that have not reached the client yet. */
const AUTO_SELECT_STATUSES: TelegramReceiptStatus[] = ['not_sent', 'failed'];
/** Cannot be ticked: no bot chat, or already waiting in a batch. */
const UNSELECTABLE_STATUSES: TelegramReceiptStatus[] = ['not_connected', 'queued'];

const isSelectable = (row: TelegramReceiptRow) => !UNSELECTABLE_STATUSES.includes(row.status);

interface SendReceiptsModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	defaultType: TelegramReceiptType;
	/** Called with the queued batch once the receipts are handed to the backend. */
	onSent: (batch: TelegramReceiptBatch) => void;
}

export default function SendReceiptsModal({ open, setOpen, defaultType, onSent }: SendReceiptsModalProps) {
	const { notify } = useNotification();
	const [receiptType, setReceiptType] = useState<TelegramReceiptType>(defaultType);
	const [date, setDate] = useState(todayTashkent());
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedValue(search.trim());
	const [page, setPage] = useState(1);
	const [selected, setSelected] = useState<Map<string, TelegramReceiptRef>>(new Map());
	const [focused, setFocused] = useState<TelegramReceiptRef | null>(null);
	// Rows already shown once: they are auto-ticked only the first time, so an untick sticks across pages.
	const seenRef = useRef(new Set<string>());

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptListQuery({
		receipt_type: receiptType,
		date: date || undefined,
		search: debouncedSearch || undefined,
		page,
		limit: PAGE_SIZE,
	});
	const sendMutation = useSendTelegramReceiptsMutation();

	const rows = useMemo(() => data?.results ?? [], [data]);
	const summary = data?.summary;
	const lastPage = data?.pagination.lastPage ?? 1;

	// A new receipt type or day is a new list: the selection starts over.
	useEffect(() => {
		seenRef.current = new Set();
		setSelected(new Map());
		setFocused(null);
		setPage(1);
	}, [receiptType, date]);

	useEffect(() => {
		setPage(1);
	}, [debouncedSearch]);

	useEffect(() => {
		const fresh = rows.filter((row) => !seenRef.current.has(receiptKey(row)));
		if (fresh.length === 0) return;
		fresh.forEach((row) => seenRef.current.add(receiptKey(row)));
		const toSelect = fresh.filter((row) => AUTO_SELECT_STATUSES.includes(row.status));
		if (toSelect.length === 0) return;
		setSelected((prev) => {
			const next = new Map(prev);
			toSelect.forEach((row) => next.set(receiptKey(row), toRef(row)));
			return next;
		});
	}, [rows]);

	const selectableRows = rows.filter(isSelectable);
	const allPageSelected = selectableRows.length > 0 && selectableRows.every((row) => selected.has(receiptKey(row)));

	// Preview: the row clicked last, else the first ticked one on this page, else the first row.
	const previewRef =
		focused ?? rows.find((row) => selected.has(receiptKey(row))) ?? (rows[0] ? toRef(rows[0]) : null);

	function toggleRow(row: TelegramReceiptRow, checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			if (checked) next.set(receiptKey(row), toRef(row));
			else next.delete(receiptKey(row));
			return next;
		});
	}

	function togglePage(checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			selectableRows.forEach((row) => {
				if (checked) next.set(receiptKey(row), toRef(row));
				else next.delete(receiptKey(row));
			});
			return next;
		});
	}

	async function handleSend() {
		try {
			const batch = await sendMutation.mutateAsync({ items: Array.from(selected.values()) });
			setOpen(false);
			onSent(batch);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, "Cheklarni yuborib bo'lmadi") });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[1100px]'>
				<ModalHeader className='bg-ca-primary text-white'>
					<ModalTitle className='flex items-center gap-2 text-white'>
						<FaPaperPlane /> Telegramga chek yuborish
					</ModalTitle>
				</ModalHeader>
				<ModalBody className='p-0'>
					<div className='grid grid-cols-1 lg:grid-cols-[1fr_320px]'>
						<div className='min-w-0 p-[15px]'>
							<div className='mb-3 grid grid-cols-1 gap-2 sm:grid-cols-[180px_150px_1fr]'>
								<div>
									<p className='mb-1 text-xs text-ca-heading'>Chek turi</p>
									<Select
										value={receiptType}
										onValueChange={(v) => setReceiptType(v as TelegramReceiptType)}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{RECEIPT_TYPE_OPTIONS.map((o) => (
												<SelectItem key={o.value} value={o.value}>
													{o.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
								<div>
									<p className='mb-1 text-xs text-ca-heading'>Chek sanasi</p>
									<DatePicker value={date} onChange={setDate} placeholder='Sana' />
								</div>
								<div>
									<p className='mb-1 text-xs text-ca-heading'>Mijozni qidirish</p>
									<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder='Ism' />
								</div>
							</div>

							<div className='overflow-x-auto rounded-[3px] border border-ca-border'>
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className='w-9 px-2.5'>
												<Checkbox
													inline
													checked={allPageSelected}
													disabled={selectableRows.length === 0}
													onCheckedChange={togglePage}
												/>
											</TableHead>
											<TableHead>Barcha mijozlar</TableHead>
											<TableHead>Chek</TableHead>
											<TableHead>To'langan ($)</TableHead>
											<TableHead>Qolgan qarz ($)</TableHead>
											<TableHead>Telegram</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody className={cn(isFetching && !isLoading && 'opacity-60')}>
										{isLoading ? (
											<TableRow>
												<TableCell colSpan={6} className='text-center'>
													Yuklanmoqda...
												</TableCell>
											</TableRow>
										) : isError ? (
											<TableRow>
												<TableCell colSpan={6} className='text-center text-ca-red'>
													<FaExclamationTriangle className='mr-1.5 inline' />
													{getApiErrorMessage(error, 'Xatolik yuz berdi')}
												</TableCell>
											</TableRow>
										) : rows.length === 0 ? (
											<TableRow>
												<TableCell colSpan={6} className='text-center'>
													Bu sanada chek topilmadi
												</TableCell>
											</TableRow>
										) : (
											rows.map((row) => {
												const key = receiptKey(row);
												const isFocused = previewRef != null && receiptKey(previewRef) === key;
												return (
													<TableRow
														key={key}
														className='cursor-pointer'
														onClick={() => setFocused(toRef(row))}
													>
														<TableCell
															className={cn('px-2.5', isFocused && 'bg-ca-silver')}
															onClick={(e) => e.stopPropagation()}
														>
															<Checkbox
																inline
																checked={selected.has(key)}
																disabled={!isSelectable(row)}
																onCheckedChange={(v) => toggleRow(row, v)}
															/>
														</TableCell>
														<TableCell
															className={cn(
																'text-ca-heading',
																isFocused && 'bg-ca-silver',
																!isSelectable(row) && 'text-ca-text',
															)}
														>
															{row.client_name}
														</TableCell>
														<TableCell className={cn(isFocused && 'bg-ca-silver')}>№ {row.number}</TableCell>
														<TableCell className={cn(isFocused && 'bg-ca-silver')}>
															{formatNumber(row.paid_amount, 2)} $
														</TableCell>
														<TableCell className={cn('font-bold text-ca-red', isFocused && 'bg-ca-silver')}>
															{formatNumber(row.remaining_debt, 2)} $
														</TableCell>
														<TableCell className={cn(isFocused && 'bg-ca-silver')}>
															<ReceiptStatusCell state={row} />
														</TableCell>
													</TableRow>
												);
											})
										)}
									</TableBody>
								</Table>
							</div>
							<div className='mt-2 flex items-center justify-between gap-2'>
								<span className='text-xs text-ca-text'>
									{data ? `${data.pagination.total} ta chek` : ''}
								</span>
								{lastPage > 1 && <Pagination page={page} totalPages={lastPage} onPageChange={setPage} />}
							</div>
						</div>

						<div className='border-t border-ca-border p-[15px] lg:border-t-0 lg:border-l'>
							<p className='mb-2 text-xs font-semibold text-ca-heading'>Mijozga shunday boradi (namuna)</p>
							<ReceiptPreview receipt={previewRef} />
							<div className='mt-4 space-y-2 text-xs'>
								<div className='flex justify-between'>
									<span>Yuboriladi</span>
									<span className='font-bold text-ca-heading'>{selected.size} ta</span>
								</div>
								<div className='flex justify-between'>
									<span>Oldin yuborilgan</span>
									<span className='font-bold text-ca-green'>{summary?.sent ?? 0} ta</span>
								</div>
								<div className='flex justify-between'>
									<span>Botga ulanmagan</span>
									<span className='font-bold text-ca-orange'>{summary?.not_connected ?? 0} ta</span>
								</div>
							</div>
							<p className='mt-3 text-[11px] text-ca-text'>
								Botga ulanmagan mijoz avval botda /start bosib, ro'yxatdan o'tishi va tasdiqlanishi kerak.
							</p>
						</div>
					</div>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button
						type='button'
						variant='primary'
						disabled={selected.size === 0}
						loading={sendMutation.isPending}
						onClick={handleSend}
					>
						<FaPaperPlane className='mr-1.5' /> {selected.size} ta chekni yuborish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}

function toRef(row: TelegramReceiptRef): TelegramReceiptRef {
	return { receipt_type: row.receipt_type, object_id: row.object_id };
}
