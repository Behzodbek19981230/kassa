import { useEffect, useState } from 'react';
import { FaBoxOpen, FaCheck, FaExpand, FaSignOutAlt, FaTimes } from 'react-icons/fa';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
	Badge,
	Button,
	Combobox,
	DatePicker,
	Input,
	Pagination,
	Panel,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatDate, formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import ClaimConfirmModal from '@/pages/BrokenClaimsPage/components/ClaimConfirmModal';
import ClaimImagesCell from '@/pages/BrokenClaimsPage/components/ClaimImagesCell';
import { formatClientPhone, REPLY_STATE_CLASS, STATUS_VARIANT } from '@/pages/BrokenClaimsPage/labels';
import { useBrokenClaimListQuery } from '@/services/broken-claim/broken-claim.queries';
import type { BrokenClaim, BrokenClaimReplyAction, BrokenClaimStatus } from '@/services/broken-claim/broken-claim.types';

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 400;
const NUMBER_LENGTH = 6;
const COLUMN_COUNT = 10;
const FILTER_KEYS = ['number', 'client', 'status', 'from', 'to'] as const;

function groupByDate(claims: BrokenClaim[]) {
	const groups: { date: string; claims: BrokenClaim[] }[] = [];
	for (const claim of claims) {
		const last = groups.at(-1);
		if (last?.date === claim.date) last.claims.push(claim);
		else groups.push({ date: claim.date, claims: [claim] });
	}
	return groups;
}

/** "Singan tovarlar" tab: claims about broken goods that clients send through the Telegram bot. */
export default function BrokenClaimsTab() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	// The filters live in the url, so coming back from a claim finds the list as it was left.
	const [searchParams, setSearchParams] = useSearchParams();
	const get = (key: string) => searchParams.get(key) ?? '';
	const page = Math.max(Number(get('page')) || 1, 1);
	const number = get('number');
	const client = get('client');
	const [typedNumber, setTypedNumber] = useState(number);
	const [typedClient, setTypedClient] = useState(client);
	const [takenClaim, setTakenClaim] = useState<BrokenClaim | null>(null);

	/** Any change but the page itself goes back to the first page. */
	function update(changes: Record<string, string>) {
		setSearchParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				next.delete('page');
				for (const [key, value] of Object.entries(changes)) {
					if (value) next.set(key, value);
					else next.delete(key);
				}
				return next;
			},
			{ replace: true },
		);
	}

	useEffect(() => {
		if (typedNumber === number && typedClient.trim() === client) return;
		const timer = setTimeout(() => update({ number: typedNumber, client: typedClient.trim() }), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [typedNumber, typedClient, number, client]);

	const { data, isLoading, isError, error, isPlaceholderData, refetch } = useBrokenClaimListQuery({
		page,
		limit: PAGE_SIZE,
		number: number || undefined,
		client: client || undefined,
		status: (get('status') as BrokenClaimStatus) || undefined,
		date_from: get('from') || undefined,
		date_to: get('to') || undefined,
	});
	const claims = data?.results ?? [];

	function openClaim(claim: BrokenClaim, action?: BrokenClaimReplyAction) {
		navigate(`/customer-order-history/broken-claims/${claim.id}${action ? `?action=${action}` : ''}`, {
			state: { listSearch: `?${searchParams.toString()}` },
		});
	}

	return (
		<Panel title='Singan tovarlar' onReload={() => refetch()} className='mb-0'>
			<div className='mb-4 flex flex-wrap items-end gap-3'>
				<div className='w-32'>
					<label htmlFor='claim-number' className='mb-1 block text-xs font-semibold text-ca-heading'>
						Ariza raqami
					</label>
					<Input
						id='claim-number'
						inputMode='numeric'
						placeholder='#000000'
						value={typedNumber && `#${typedNumber}`}
						onChange={(e) => setTypedNumber(e.target.value.replace(/\D/g, '').slice(0, NUMBER_LENGTH))}
					/>
				</div>
				<div className='w-52'>
					<label htmlFor='claim-client' className='mb-1 block text-xs font-semibold text-ca-heading'>
						Mijoz
					</label>
					<Input
						id='claim-client'
						type='search'
						placeholder='Ism yoki telefon'
						value={typedClient}
						onChange={(e) => setTypedClient(e.target.value)}
					/>
				</div>
				<div className='w-52'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Holati</label>
					<Combobox
						value={get('status')}
						onChange={(value) => update({ status: value })}
						options={data?.statuses ?? []}
						placeholder='Barchasi'
						clearable
					/>
				</div>
				<div>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanadan</label>
					<DatePicker value={get('from')} onChange={(value) => update({ from: value })} />
				</div>
				<div>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Sanagacha</label>
					<DatePicker value={get('to')} onChange={(value) => update({ to: value })} />
				</div>
				{(FILTER_KEYS.some(get) || typedNumber || typedClient) && (
					<Button
						type='button'
						variant='default'
						size='sm'
						onClick={() => {
							setTypedNumber('');
							setTypedClient('');
							update(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])));
						}}
					>
						Tozalash
					</Button>
				)}
			</div>

			<div className={cn('overflow-x-auto border border-ca-border', isPlaceholderData && 'opacity-60')}>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>№</TableHead>
							<TableHead>Sana</TableHead>
							<TableHead>Ariza raqami</TableHead>
							<TableHead>Vaqt</TableHead>
							<TableHead>Mijoz</TableHead>
							<TableHead>Rasm</TableHead>
							<TableHead>Ariza matni</TableHead>
							<TableHead>Holati</TableHead>
							<TableHead>Botga javob</TableHead>
							<TableHead className='text-right'>Harakatlar</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{(isLoading || isError || claims.length === 0) && (
							<TableRow>
								<TableCell colSpan={COLUMN_COUNT} className={cn('text-center', isError && 'text-ca-red')}>
									{isLoading
										? 'Yuklanmoqda...'
										: isError
											? getApiErrorMessage(error, 'Xatolik yuz berdi')
											: 'Bunday ariza topilmadi'}
								</TableCell>
							</TableRow>
						)}
						{!isError &&
							groupByDate(claims).map((group) =>
								group.claims.map((claim, index) => {
									const reply = claim.last_reply;
									return (
										<TableRow key={claim.id}>
											<TableCell>{claim.order_number}</TableCell>
											{index === 0 && (
												<TableCell rowSpan={group.claims.length} className='font-semibold text-ca-heading'>
													{formatDate(group.date)}
												</TableCell>
											)}
											<TableCell>
												<button
													type='button'
													className='font-bold text-ca-theme underline underline-offset-2'
													onClick={() => openClaim(claim)}
												>
													#{claim.number}
												</button>
											</TableCell>
											<TableCell>{formatDateTime(claim.created_time).split(' ')[1]}</TableCell>
											<TableCell>
												<span className='font-semibold text-ca-heading'>{claim.client_name}</span>
												<div className='text-xs whitespace-nowrap'>{formatClientPhone(claim.client_phone)}</div>
											</TableCell>
											<TableCell>
												<ClaimImagesCell
													images={claim.images}
													label={`Ariza #${claim.number}`}
													onClick={() => openClaim(claim)}
												/>
											</TableCell>
											<TableCell className='max-w-[420px] min-w-56'>
												<div className='line-clamp-2 wrap-anywhere'>{claim.text}</div>
											</TableCell>
											<TableCell>
												<Badge variant={STATUS_VARIANT[claim.status]} className='whitespace-nowrap'>
													{claim.status_display}
												</Badge>
											</TableCell>
											<TableCell>
												{reply ? (
													<>
														<span className={cn('font-semibold', REPLY_STATE_CLASS[reply.state])}>
															{reply.state_display}
														</span>
														<div className='text-xs'>
															{reply.note || formatDateTime(reply.sent_at ?? reply.created_time)}
														</div>
													</>
												) : (
													'Javob berilmagan'
												)}
											</TableCell>
											<TableCell>
												<div className='flex justify-end gap-1.5'>
													{canWrite && claim.can_accept && (
														<Button
															type='button'
															variant='success'
															size='icon'
															title='Qabul qilish'
															aria-label='Qabul qilish'
															onClick={() => openClaim(claim, 'accept')}
														>
															<FaCheck />
														</Button>
													)}
													{canWrite && claim.can_reject && (
														<Button
															type='button'
															variant='danger'
															size='icon'
															title='Otkaz qilish'
															aria-label='Otkaz qilish'
															onClick={() => openClaim(claim, 'reject')}
														>
															<FaTimes />
														</Button>
													)}
													{canWrite && claim.can_ready && (
														<Button
															type='button'
															variant='success'
															size='icon'
															title="Tayyor bo'ldi"
															aria-label="Tayyor bo'ldi"
															onClick={() => openClaim(claim, 'ready')}
														>
															<FaBoxOpen />
														</Button>
													)}
													{canWrite && claim.can_take && (
														<Button
															type='button'
															variant='info'
															size='icon'
															title='Mijoz olib ketdi'
															aria-label='Mijoz olib ketdi'
															onClick={() => setTakenClaim(claim)}
														>
															<FaSignOutAlt />
														</Button>
													)}
													<Button
														type='button'
														variant='default'
														size='icon'
														title="Ko'rish"
														aria-label="Ko'rish"
														onClick={() => openClaim(claim)}
													>
														<FaExpand />
													</Button>
												</div>
											</TableCell>
										</TableRow>
									);
								}),
							)}
					</TableBody>
				</Table>
			</div>

			{data && data.pagination.lastPage > 1 && (
				<div className='mt-3 flex justify-end'>
					<Pagination
						page={page}
						totalPages={data.pagination.lastPage}
						onPageChange={(next) => update({ page: next > 1 ? String(next) : '' })}
					/>
				</div>
			)}

			{takenClaim && <ClaimConfirmModal action='taken' claim={takenClaim} onClose={() => setTakenClaim(null)} />}
		</Panel>
	);
}
