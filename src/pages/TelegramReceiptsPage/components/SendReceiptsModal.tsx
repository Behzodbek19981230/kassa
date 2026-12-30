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
import { skippedSummary } from '@/pages/TelegramReceiptsPage/components/jobNotice';
import { SendErrorNotice } from '@/pages/TelegramReceiptsPage/components/ReceiptBlockers';
import ReceiptPreview from '@/pages/TelegramReceiptsPage/components/ReceiptPreview';
import { ReceiptStatusCell, WAITING_SEND_WARNING } from '@/pages/TelegramReceiptsPage/components/ReceiptStatus';
import {
	useSendTelegramReceiptsMutation,
	useTelegramReceiptListQuery,
} from '@/services/telegram-receipt/telegram-receipt.queries';
import {
	RECEIPT_TYPE_OPTIONS,
	receiptKey,
	toReceiptRef,
	type TelegramReceiptJobResponse,
	type TelegramReceiptRef,
	type TelegramReceiptRow,
	type TelegramReceiptSendItem,
	type TelegramReceiptState,
	type TelegramReceiptType,
} from '@/services/telegram-receipt/telegram-receipt.types';

/** The whole day in one list (the backend's maximum); a day rarely has more receipts than this. */
const LIST_LIMIT = 1000;

/** Ticked when first shown: receipts that are not in the client's chat (the backend's default for "send all"). */
const AUTO_SELECT_STATES: TelegramReceiptState[] = ['not_sent', 'failed', 'deleted'];

const toSendItem = (row: TelegramReceiptRow): TelegramReceiptSendItem => ({
	...toReceiptRef(row),
	// An already sent receipt goes out again only when asked for explicitly; the user ticked it, so it is.
	...(row.state === 'sent' ? { resend: true } : {}),
});

interface SendReceiptsModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	defaultType: TelegramReceiptType;
	/** Called once the backend has queued the receipts, with the job and the receipts' day. */
	onSent: (response: TelegramReceiptJobResponse, date: string) => void;
}

export default function SendReceiptsModal({ open, setOpen, defaultType, onSent }: SendReceiptsModalProps) {
	const { notify } = useNotification();
	const [receiptType, setReceiptType] = useState<TelegramReceiptType>(defaultType);
	const [date, setDate] = useState(todayTashkent());
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedValue(search.trim());
	const [selected, setSelected] = useState<Map<string, TelegramReceiptSendItem>>(new Map());
	const [replacePrevious, setReplacePrevious] = useState(true);
	const [focused, setFocused] = useState<TelegramReceiptRef | null>(null);
	// Rows already shown once are auto-ticked only that first time, so an untick survives a new search.
	const seenRef = useRef(new Set<string>());

	const { data, isLoading, isFetching, isError, error } = useTelegramReceiptListQuery({
		date,
		type: receiptType,
		search: debouncedSearch || undefined,
		limit: LIST_LIMIT,
	});
	const sendMutation = useSendTelegramReceiptsMutation();

	const rows = useMemo(() => data?.results ?? [], [data]);
	const counts = data?.counts;
	const truncated = (data?.pagination.total ?? 0) > rows.length;

	// Another receipt type or day is another list: the selection starts over.
	useEffect(() => {
		seenRef.current = new Set();
		setSelected(new Map());
		setFocused(null);
	}, [receiptType, date]);

	useEffect(() => {
		const fresh = rows.filter((row) => !seenRef.current.has(receiptKey(row)));
		if (fresh.length === 0) return;
		fresh.forEach((row) => seenRef.current.add(receiptKey(row)));
		const toSelect = fresh.filter((row) => row.can_send && AUTO_SELECT_STATES.includes(row.state));
		if (toSelect.length === 0) return;
		setSelected((prev) => {
			const next = new Map(prev);
			toSelect.forEach((row) => next.set(receiptKey(row), toSendItem(row)));
			return next;
		});
	}, [rows]);

	const selectableRows = rows.filter((row) => row.can_send);
	const allSelected = selectableRows.length > 0 && selectableRows.every((row) => selected.has(receiptKey(row)));
	const hasWaitingSelected = rows.some((row) => row.state === 'waiting' && selected.has(receiptKey(row)));
	const resendCount = Array.from(selected.values()).filter((item) => item.resend).length;

	// Preview: the row clicked last, else the first ticked one, else the first row.
	const previewRef =
		focused ?? rows.find((row) => selected.has(receiptKey(row))) ?? (rows[0] ? toReceiptRef(rows[0]) : null);

	function toggleRow(row: TelegramReceiptRow, checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			if (checked) next.set(receiptKey(row), toSendItem(row));
			else next.delete(receiptKey(row));
			return next;
		});
	}

	function toggleAll(checked: boolean) {
		setSelected((prev) => {
			const next = new Map(prev);
			selectableRows.forEach((row) => {
				if (checked) next.set(receiptKey(row), toSendItem(row));
				else next.delete(receiptKey(row));
			});
			return next;
		});
	}

	async function handleSend() {
		try {
			const response = await sendMutation.mutateAsync({
				items: Array.from(selected.values()),
				replace_previous: replacePrevious,
			});
			const skipped = skippedSummary(response.skipped);
			if (skipped) notify({ title: `${response.job.total} ta chek navbatga qo'yildi`, text: `O'tkazib yuborildi: ${skipped}` });
			setOpen(false);
			onSent(response, date);
		} catch {
			// Shown in this window by SendErrorNotice.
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
					{sendMutation.isError && (
						<div className='px-[15px] pt-[15px]'>
							<SendErrorNotice error={sendMutation.error} />
						</div>
					)}
					<div className='grid grid-cols-1 lg:grid-cols-[1fr_320px]'>
						<div className='min-w-0 p-[15px]'>
							{/* Above the table: inside a modal the select menu opens in place and must not slide under it. */}
							<div className='relative z-10 mb-3 grid grid-cols-1 gap-2 sm:grid-cols-[180px_150px_1fr]'>
								<div>
									<p className='mb-1 text-xs text-ca-heading'>Chek turi</p>
									<Select value={receiptType} onValueChange={(v) => setReceiptType(v as TelegramReceiptType)}>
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
									<Input
										value={search}
										onChange={(e) => setSearch(e.target.value)}
										placeholder='Ism, telefon yoki chek raqami'
									/>
								</div>
							</div>

							<div className='max-h-[55vh] overflow-auto rounded-[3px] border border-ca-border'>
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className='w-9 px-2.5'>
												<Checkbox
													inline
													checked={allSelected}
													disabled={selectableRows.length === 0}
													onCheckedChange={toggleAll}
												/>
											</TableHead>
											<TableHead>Barcha mijozlar</TableHead>
											<TableHead>Chek</TableHead>
											<TableHead>{receiptType === 'vozvrat' ? 'Qaytarilgan pul ($)' : "To'langan ($)"}</TableHead>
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
												const cell = cn(isFocused && 'bg-ca-silver');
												return (
													<TableRow
														key={key}
														className='cursor-pointer'
														onClick={() => setFocused(toReceiptRef(row))}
													>
														<TableCell className={cn('px-2.5', cell)} onClick={(e) => e.stopPropagation()}>
															<Checkbox
																inline
																checked={selected.has(key)}
																disabled={!row.can_send}
																onCheckedChange={(v) => toggleRow(row, v)}
															/>
														</TableCell>
														<TableCell className={cn(row.can_send ? 'text-ca-heading' : 'text-ca-text', cell)}>
															{row.client_name}
														</TableCell>
														<TableCell className={cell}>№ {row.id}</TableCell>
														<TableCell className={cell}>{formatNumber(row.paid, 2)} $</TableCell>
														<TableCell className={cn('font-bold text-ca-red', cell)}>
															{formatNumber(row.remaining_debt, 2)} $
														</TableCell>
														<TableCell className={cell}>
															<ReceiptStatusCell row={row} />
														</TableCell>
													</TableRow>
												);
											})
										)}
									</TableBody>
								</Table>
							</div>
							<p className='mt-2 text-xs text-ca-text'>
								{data && `${data.pagination.total} ta chek`}
								{truncated && `, birinchi ${rows.length} tasi ko'rsatilmoqda`}
							</p>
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
									<span className='font-bold text-[#22c55e]'>{counts?.sent ?? 0} ta</span>
								</div>
								<div className='flex justify-between'>
									<span>Botga ulanmagan</span>
									<span className='font-bold text-[#f59e0b]'>{counts?.not_connected ?? 0} ta</span>
								</div>
							</div>
							{hasWaitingSelected && (
								<p className='mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#f59e0b]'>
									<FaExclamationTriangle className='shrink-0' /> {WAITING_SEND_WARNING}
								</p>
							)}
							{resendCount > 0 && (
								<div className='mt-3'>
									<Checkbox
										inline
										label="Avvalgi xabarni o'chirib yuborish"
										checked={replacePrevious}
										onCheckedChange={setReplacePrevious}
									/>
									<p className='mt-0.5 pl-6 text-[11px] text-ca-text'>
										{resendCount} ta chek oldin yuborilgan. Yangisi yetgach eskisi o'chadi (48 soatdan eskisi
										qoladi).
									</p>
								</div>
							)}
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
