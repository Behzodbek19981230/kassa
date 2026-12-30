import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import {
	Badge,
	Button,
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
	TableCell,
	TableHead,
	TableRow,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { BackButton } from '@/pages/Logistics/components/BackButton';
import { formatDollar, formatYuan } from '@/pages/Logistics/money';
import { type CARGO_STATES, PAGE_SIZES, type TRIP_STATES } from '@/pages/Logistics/options';
import type { PaginationMeta } from '@/services/api/types';
import type { MoneyPair } from '@/services/logistics/logistics.types';

// ---------- Table cells ----------

export function Th({ num, className, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { num?: boolean }) {
	return (
		<TableHead
			className={cn('bg-ca-theme px-2.5 whitespace-nowrap text-white', num && 'text-right', className)}
			{...props}
		/>
	);
}

/** `num`: right-aligned figures that never wrap. `strong`: the value a row is read for. */
export function Td({
	num,
	strong,
	className,
	...props
}: TdHTMLAttributes<HTMLTableCellElement> & { num?: boolean; strong?: boolean }) {
	return (
		<TableCell
			className={cn(
				'px-2.5 py-2 text-xs',
				num && 'text-right whitespace-nowrap tabular-nums',
				strong && 'font-semibold text-ca-heading',
				className,
			)}
			{...props}
		/>
	);
}

/** Totals row at the bottom of a table. */
export const TOTAL_ROW_CLASS = '[&>td]:bg-ca-muted [&>td]:font-semibold [&>td]:text-ca-heading';

interface ListQuery {
	isLoading: boolean;
	isError: boolean;
	error: unknown;
}

/** The loading / error / empty row of a table; nothing when there are rows to show. */
export function TableStatus({
	query,
	count,
	colSpan,
	empty = "Ma'lumot topilmadi",
}: {
	query: ListQuery;
	count: number;
	colSpan: number;
	empty?: string;
}) {
	if (!query.isLoading && !query.isError && count > 0) return null;
	let content: ReactNode = empty;
	if (query.isLoading) content = 'Yuklanmoqda...';
	else if (query.isError) content = <ErrorText error={query.error} />;
	return (
		<TableRow>
			<Td colSpan={colSpan} className='py-4 text-center'>
				{content}
			</Td>
		</TableRow>
	);
}

function ErrorText({ error }: { error: unknown }) {
	return (
		<span className='text-ca-red'>
			<FaExclamationTriangle className='mr-1.5 inline' />
			{getApiErrorMessage(error, 'Xatolik yuz berdi')}
		</span>
	);
}

/** Loading / error text shown in place of a page whose document isn't there yet. `backTo`: where its "Orqaga" leads. */
export function PageStatus({ query, backTo }: { query: ListQuery; backTo: string }) {
	return (
		<div className='rounded-[3px] bg-ca-silver-light p-8 text-center text-xs'>
			{query.isError ? (
				<div className='flex flex-col items-center gap-4'>
					<ErrorText error={query.error} />
					<BackButton fallback={backTo} />
				</div>
			) : (
				'Yuklanmoqda...'
			)}
		</div>
	);
}

// ---------- Money ----------

/** Yuan with the dollars under it. */
export function Money({
	yuan,
	dollar,
	negative = false,
}: {
	yuan: string | number | null | undefined;
	dollar: string | number | null | undefined;
	negative?: boolean;
}) {
	const sign = negative ? '−' : '';
	return (
		<>
			{sign}
			{formatYuan(yuan)}
			<small className='block text-[11px] font-normal text-ca-text'>
				{sign}
				{formatDollar(dollar)}
			</small>
		</>
	);
}

/** A `{ yuan, dollar }` sum; nothing for null (a price of 0 pieces). */
export function Pair({ sum, negative }: { sum?: MoneyPair | null; negative?: boolean }) {
	return sum ? <Money yuan={sum.yuan} dollar={sum.dollar} negative={negative} /> : null;
}

/** Expenses of a document in a list. `emptyText` stands for a zero while they can't have been typed yet. */
export function ListExpense({ yuan, dollar, emptyText }: { yuan?: string; dollar?: string; emptyText?: string }) {
	if (emptyText && !Number(yuan)) return <small className='text-[11px] text-ca-text'>{emptyText}</small>;
	return <Money yuan={yuan} dollar={dollar} />;
}

/** Whether to draw a money column: the backend leaves the field out for roles that may not see prices. */
export function hasField<T extends object>(rows: T[], key: keyof T, whenEmpty: boolean) {
	return rows.length > 0 ? rows.some((row) => row[key] !== undefined) : whenEmpty;
}

// ---------- Small pieces ----------

export function StateBadge({
	state,
	styles,
	label,
	onHeader = false,
}: {
	state: string;
	styles: typeof CARGO_STATES | typeof TRIP_STATES;
	label?: string;
	/** Outlined, so a blue badge stands out on a panel's blue header. */
	onHeader?: boolean;
}) {
	const style = (styles as Record<string, (typeof CARGO_STATES)['road'] | undefined>)[state];
	return (
		<Badge variant={style?.variant} className={cn('px-2.5 py-1 text-xs whitespace-nowrap', onHeader && 'ring-1 ring-white/80')}>
			{label || style?.label || state}
		</Badge>
	);
}

export function InfoGrid({ items }: { items: [label: string, value: ReactNode][] }) {
	return (
		<div className='grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-6'>
			{items.map(([label, value]) => (
				<div key={label} className='min-w-0'>
					<div className='text-[11px] text-ca-text'>{label}</div>
					<div className='text-sm font-semibold break-words text-ca-heading'>{value || '—'}</div>
				</div>
			))}
		</div>
	);
}

/** Filters share the whole width of the panel, however many there are. */
export function Filters({ children }: { children: ReactNode }) {
	return <div className='mb-4 grid grid-cols-[repeat(auto-fit,minmax(155px,1fr))] gap-3'>{children}</div>;
}

export function Filter({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className='min-w-0'>
			<div className='mb-1 text-xs font-semibold text-ca-heading'>{label}</div>
			{children}
		</div>
	);
}

export function FormError({ message }: { message: string }) {
	if (!message) return null;
	return (
		<div role='alert' className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
			{message}
		</div>
	);
}

export function Pager({
	meta,
	page,
	limit,
	onPage,
	onLimit,
}: {
	meta?: PaginationMeta;
	page: number;
	limit: number;
	onPage: (page: number) => void;
	onLimit: (limit: number) => void;
}) {
	if (!meta || meta.total === 0) return null;
	return (
		<div className='mt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs'>
			<div className='flex items-center gap-3'>
				<Select value={String(limit)} onValueChange={(value) => onLimit(Number(value))}>
					<SelectTrigger className='h-[26px] w-[64px]'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{PAGE_SIZES.map((size) => (
							<SelectItem key={size} value={String(size)}>
								{size}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				Jami: {formatNumber(meta.total)}
			</div>
			<Pagination page={page} totalPages={Math.max(meta.lastPage, 1)} onPageChange={onPage} />
		</div>
	);
}

/** "Are you sure?" dialog. Stays open with the backend's message when the action fails. */
export function ConfirmModal({
	title,
	children,
	confirmLabel,
	variant = 'danger',
	loading,
	error,
	onConfirm,
	onClose,
}: {
	title: string;
	children: ReactNode;
	confirmLabel: string;
	variant?: 'danger' | 'success';
	loading: boolean;
	error?: unknown;
	onConfirm: () => void;
	onClose: () => void;
}) {
	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{title}</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormError message={error ? getApiErrorMessage(error, 'Xatolik yuz berdi') : ''} />
					{children}
				</ModalBody>
				<ModalFooter>
					<Button variant='white' onClick={onClose}>
						Bekor qilish
					</Button>
					<Button variant={variant} loading={loading} onClick={onConfirm}>
						{confirmLabel}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
