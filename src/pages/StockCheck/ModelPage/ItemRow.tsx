import { type KeyboardEvent, useState } from 'react';
import { FaCheck } from 'react-icons/fa';
import { Badge, Button, Combobox, Input, PriceInput, TableRow, useNotification } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import { Difference } from '@/pages/Logistics/components/Difference';
import { Td } from '@/pages/Logistics/components/shared';
import { FIRM_LABEL, formatSum, needsShares, SHORTAGE_REASONS, SURPLUS_REASONS } from '@/pages/StockCheck/options';
import { useSaveCheckItemMutation } from '@/services/stock-check/stock-check.queries';
import type { CheckItem, CheckItemPayload, CheckReason, ItemShare } from '@/services/stock-check/stock-check.types';

const NEED_CLASS = 'rounded-[3px] ring-1 ring-ca-red';
const NOTE_MAX_LENGTH = 255;

interface ItemRowProps {
	checkId: number;
	brand: number;
	item: CheckItem;
	index: number;
	canEdit: boolean;
	isFinished: boolean;
	onMovement: () => void;
	onShares: () => void;
}

/** One product. Whatever is entered is saved at once and the row takes the values the backend answers with. */
export default function ItemRow({
	checkId,
	brand,
	item,
	index,
	canEdit,
	isFinished,
	onMovement,
	onShares,
}: ItemRowProps) {
	const { notify } = useNotification();
	const mutation = useSaveCheckItemMutation(checkId, brand, item.sklad_product);
	const label = [item.name, item.size, item.type_name].filter(Boolean).join(' ');

	/** Resolves once the backend has answered, whatever the answer was. */
	async function save(payload: CheckItemPayload) {
		try {
			await mutation.mutateAsync(payload);
		} catch (err) {
			notify({ title: label, text: getApiErrorMessage(err, "Saqlab bo'lmadi") });
		}
	}

	// What the last request in flight will make of the count; otherwise what is saved.
	const sent = mutation.isPending ? mutation.variables.counted : undefined;
	const counted = sent === undefined ? item.counted : sent;
	const hasDiff = Boolean(item.diff);

	return (
		<TableRow>
			<Td>{index}</Td>
			<Td strong>{item.name}</Td>
			<Td>{item.size}</Td>
			<Td>{item.type_name}</Td>
			<Td num>
				{isFinished ? (
					formatNumber(item.base)
				) : (
					<button
						type='button'
						className='text-ca-theme underline'
						title='Bu son qayerdan chiqdi'
						aria-label={`${label}: bazada ${item.base}, qayerdan chiqdi`}
						onClick={onMovement}
					>
						{formatNumber(item.base)}
					</button>
				)}
			</Td>
			<Td num>{formatNumber(item.band)}</Td>
			<Td num strong>
				{formatNumber(item.must)}
			</Td>
			<Td num strong className={cn(canEdit && 'w-[140px] py-1.5')}>
				{canEdit ? (
					<CountInput
						label={label}
						counted={counted}
						must={item.must}
						onSave={(value) => save({ counted: value })}
						onInvalid={() => notify({ title: label, text: 'Butun son kiriting' })}
					/>
				) : (
					formatNumber(item.counted)
				)}
			</Td>
			<Td num strong>
				<Difference value={item.counted === null ? null : item.diff} />
			</Td>
			<Td num>{hasDiff && formatSum(item.diff_sum)}</Td>
			<Td className={cn(canEdit && 'min-w-[190px] py-1.5')}>
				<Reason item={item} canEdit={canEdit} onChange={(reason) => save({ reason })} />
			</Td>
			<Td className={cn(canEdit && 'min-w-[170px] py-1.5')}>
				{needsShares(item.reason) && <Shares item={item} canEdit={canEdit} onEdit={onShares} />}
			</Td>
			<Td className={cn(canEdit && 'min-w-[150px] py-1.5')}>
				{canEdit && hasDiff ? (
					<NoteInput label={label} note={item.note} onSave={(note) => save({ note })} />
				) : (
					item.note
				)}
			</Td>
			{isFinished && (
				<Td num>
					{item.base_after === null || item.base_before === item.base_after ? (
						"o'zgarmadi"
					) : (
						<>
							{formatNumber(item.base_before)} →{' '}
							<b className='text-ca-heading'>{formatNumber(item.base_after)}</b>
						</>
					)}
				</Td>
			)}
		</TableRow>
	);
}

/** Enter goes on to the count of the next row. */
function focusNextCount(event: KeyboardEvent<HTMLInputElement>) {
	if (event.key !== 'Enter') return;
	event.preventDefault();
	const input = event.currentTarget;
	const inputs = [...(input.closest('table')?.querySelectorAll<HTMLInputElement>('input[data-count]') ?? [])];
	const next = inputs[inputs.indexOf(input) + 1];
	if (next) {
		next.focus();
		next.select();
	} else {
		input.blur();
	}
}

function CountInput({
	label,
	counted,
	must,
	onSave,
	onInvalid,
}: {
	label: string;
	counted: number | null;
	must: number;
	onSave: (counted: number | null) => Promise<void>;
	onInvalid: () => void;
}) {
	/** Text being typed or saved; null: the saved count is shown. */
	const [draft, setDraft] = useState<string | null>(null);
	const text = draft ?? (counted === null ? '' : String(counted));

	async function commit() {
		if (draft === null) return;
		const entered = draft.replace(/\s/g, '');
		if (!/^\d{0,7}$/.test(entered)) {
			onInvalid();
			setDraft(null);
			return;
		}
		const value = entered === '' ? null : Number(entered);
		if (value !== counted) await onSave(value);
		// Unless the user has typed something else meanwhile.
		setDraft((current) => (current === draft ? null : current));
	}

	return (
		<div className='flex gap-1.5'>
			<PriceInput
				data-count
				inputMode='numeric'
				decimals={0}
				maxIntegerDigits={7}
				className='min-w-16 px-2 text-right font-semibold'
				aria-label={`${label}: sanaldi`}
				value={text}
				onChange={(value) => setDraft(value.replace('.', ''))}
				onBlur={() => void commit()}
				onKeyDown={focusNextCount}
			/>
			<Button
				type='button'
				variant='success'
				size='icon'
				className={cn('shrink-0 self-center', text !== '' && 'invisible')}
				title="Son to'g'ri"
				aria-label={`${label}: soni to'g'ri`}
				onClick={() => void onSave(must)}
			>
				<FaCheck />
			</Button>
		</div>
	);
}

function NoteInput({ label, note, onSave }: { label: string; note: string; onSave: (note: string) => Promise<void> }) {
	const [draft, setDraft] = useState<string | null>(null);

	async function commit() {
		if (draft === null) return;
		const value = draft.trim();
		if (value !== note) await onSave(value);
		setDraft((current) => (current === draft ? null : current));
	}

	return (
		<Input
			aria-label={`${label}: izoh`}
			maxLength={NOTE_MAX_LENGTH}
			value={draft ?? note}
			onChange={(e) => setDraft(e.target.value)}
			onBlur={() => void commit()}
			onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
		/>
	);
}

function Reason({
	item,
	canEdit,
	onChange,
}: {
	item: CheckItem;
	canEdit: boolean;
	onChange: (reason: CheckReason) => void;
}) {
	if (item.recount) {
		return (
			<>
				<Badge variant='warning' className='px-2 py-1 text-[11px]'>
					Qayta sanang
				</Badge>{' '}
				{item.recount}
			</>
		);
	}
	if (!item.diff) return null;
	if (!canEdit) return item.reason_display;
	return (
		<Combobox
			value={item.reason}
			onChange={(value) => value && value !== item.reason && onChange(value as CheckReason)}
			options={item.diff < 0 ? SHORTAGE_REASONS : SURPLUS_REASONS}
			placeholder='Sababini tanlang'
			className={item.reason ? undefined : NEED_CLASS}
			wrapOptions
		/>
	);
}

const shareText = (share: ItemShare, withCount: boolean) =>
	`${share.user === null ? FIRM_LABEL : share.name}${withCount ? ` ${formatNumber(share.count)}` : ''}`;

function Shares({ item, canEdit, onEdit }: { item: CheckItem; canEdit: boolean; onEdit: () => void }) {
	const all = item.shares.map((share) => shareText(share, item.shares.length > 1));
	if (!canEdit) return all.join(', ');

	const hidden = all.length - 2;
	const text = hidden > 0 ? `${all.slice(0, 2).join(', ')} va yana ${hidden} kishi` : all.join(', ');
	return (
		<Button
			type='button'
			variant='white'
			className={cn('h-auto min-h-[34px] w-full justify-start text-left lg:h-auto', all.length === 0 && NEED_CLASS)}
			title={all.join(', ')}
			onClick={onEdit}
		>
			{text || 'Tanlang'}
		</Button>
	);
}
