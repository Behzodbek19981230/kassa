import { isAxiosError } from 'axios';
import { type KeyboardEvent, useRef, useState } from 'react';
import { FaTimes, FaUndo } from 'react-icons/fa';
import {
	Button,
	Input,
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
	useAssignTransferEmployeesMutation,
	useTransferEmployeesQuery,
} from '@/services/warehouse-transfer/warehouse-transfer.queries';
import type { WarehouseTransferAssignableEmployee } from '@/services/warehouse-transfer/warehouse-transfer.types';

type Employee = WarehouseTransferAssignableEmployee;

/** Group headings in display order; any other role goes last under its own name. */
const ROLE_GROUPS: Record<string, string> = {
	sklad_manager: 'Sklad managerlar',
	sklad_xodim: 'Sklad xodimlari',
	sotuvchi: 'Sotuvchilar',
	manager: 'Managerlar',
	admin: 'Adminlar',
};

/** Letters and digits only, so apostrophe variants (o' / oʻ / o‘) and spaces don't matter. */
const normalize = (text: string) => text.toLowerCase().replace(/\p{Lm}|[^\p{L}\p{N}]/gu, '');

function matches(employee: Employee, query: string) {
	const words = employee.name.split(' ');
	return normalize(employee.name).includes(query) || normalize(words.reverse().join('')).includes(query);
}

function groupByRole(employees: Employee[]) {
	const order = Object.keys(ROLE_GROUPS);
	const rank = (role: string) => (order.includes(role) ? order.indexOf(role) : order.length);
	const groups = new Map<string, Employee[]>();
	const sorted = [...employees].sort((a, b) => rank(a.role) - rank(b.role) || a.name.localeCompare(b.name));
	for (const employee of sorted) {
		groups.set(employee.role, [...(groups.get(employee.role) ?? []), employee]);
	}
	return [...groups.entries()];
}

/** A 400 may name the employees it is about: `{"employees": "...", "ids": [9]}`. */
function assignErrorMessage(err: unknown, employees: Employee[]) {
	const message = getApiErrorMessage(err, 'Biriktirishda xatolik yuz berdi');
	const ids: unknown = isAxiosError(err) ? err.response?.data?.ids : undefined;
	if (!Array.isArray(ids)) return message;
	const names = employees.filter((e) => ids.map(Number).includes(e.id)).map((e) => e.name);
	return names.length > 0 ? `${message} (${names.join(', ')})` : message;
}

interface AssignEmployeesModalProps {
	transferId: number;
	fromName: string;
	toName: string;
	itemsCount?: number;
	/** Employees are already assigned and are being changed. */
	isReassign: boolean;
	onClose: () => void;
}

export default function AssignEmployeesModal({
	transferId,
	fromName,
	toName,
	itemsCount,
	isReassign,
	onClose,
}: AssignEmployeesModalProps) {
	const { notify } = useNotification();
	const { data, isLoading, isError, error: loadError } = useTransferEmployeesQuery(transferId);
	const assignMutation = useAssignTransferEmployeesMutation();
	const searchRef = useRef<HTMLInputElement>(null);
	const [search, setSearch] = useState('');
	// Null until the user changes something: the selection is then whoever is assigned now.
	const [picked, setPicked] = useState<number[] | null>(null);
	const [error, setError] = useState('');

	const employees = data ?? [];
	const selectedIds = picked ?? employees.filter((e) => e.is_assigned).map((e) => e.id);
	const selected = selectedIds.flatMap((id) => employees.find((e) => e.id === id) ?? []);
	const removed = employees.filter((e) => e.is_assigned && !selectedIds.includes(e.id));
	const hasChanges = removed.length > 0 || selected.some((e) => !e.is_assigned);
	const withoutBot = selected.filter((e) => !e.is_connected).length;
	const found = employees.filter((e) => matches(e, normalize(search)));
	const groups = groupByRole(found);

	function toggle(id: number) {
		setError('');
		setPicked(selectedIds.includes(id) ? selectedIds.filter((s) => s !== id) : [...selectedIds, id]);
	}

	// Enter picks the first match, so several people can be added from the keyboard.
	function handleSearchKeyDown(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		const first = groups[0]?.[1][0];
		if (!normalize(search) || !first) return;
		toggle(first.id);
		setSearch('');
	}

	async function handleSave() {
		setError('');
		try {
			await assignMutation.mutateAsync({ id: transferId, employees: selected.map((e) => e.id) });
			notify({ title: `№${transferId}: hodimlar saqlandi`, text: isReassign ? undefined : 'Transfer Jarayonda' });
			onClose();
		} catch (err) {
			setError(assignErrorMessage(err, employees));
		}
	}

	const chip = (employee: Employee, isRemoved: boolean) => {
		const botNote = !isReassign || !employee.is_connected
			? ''
			: isRemoved
				? ", rasm o'chadi"
				: employee.is_assigned
					? ''
					: ', rasm boradi';
		return (
			<span
				key={employee.id}
				className={cn(
					'inline-flex items-center gap-1.5 rounded-[3px] py-1 pr-1 pl-2.5 text-ca-heading',
					isRemoved ? 'bg-ca-red/15' : employee.is_connected ? 'bg-ca-theme/15' : 'bg-ca-orange/20',
				)}
			>
				{employee.name}
				{botNote}
				<button
					type='button'
					className='flex h-5 w-5 items-center justify-center rounded-[2px] text-[10px] hover:bg-ca-text/20'
					aria-label={`${employee.name}: ${isRemoved ? 'qaytarish' : 'olib tashlash'}`}
					disabled={assignMutation.isPending}
					onClick={() => {
						toggle(employee.id);
						searchRef.current?.focus();
					}}
				>
					{isRemoved ? <FaUndo /> : <FaTimes />}
				</button>
			</span>
		);
	};

	return (
		<Modal open onOpenChange={(open) => !open && !assignMutation.isPending && onClose()}>
			<ModalContent className='max-w-[940px]'>
				<ModalHeader>
					<ModalTitle>
						{isReassign
							? `№${transferId} transfer hodimlarini almashtirish`
							: `№${transferId} transferni hodimga biriktirish`}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<div className='mb-3 flex flex-wrap items-end gap-x-6 gap-y-3'>
						<div>
							<div className='text-sm font-semibold text-ca-heading'>
								{fromName} → {toName}
							</div>
							{itemsCount !== undefined && `${itemsCount} xil tovar`}
						</div>
						<div className='min-w-60 flex-1'>
							<label htmlFor='assign-search' className='mb-1 block font-semibold text-ca-heading'>
								Hodimni qidirish
							</label>
							<Input
								id='assign-search'
								ref={searchRef}
								type='search'
								autoComplete='off'
								placeholder='Ism yoki familiya'
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								onKeyDown={handleSearchKeyDown}
							/>
						</div>
					</div>

					<div className='h-[min(410px,45vh)] min-h-48 overflow-auto rounded-[3px] border border-ca-border px-2.5 pb-2.5'>
						{isLoading ? (
							<p className='py-4 text-center'>Yuklanmoqda...</p>
						) : isError ? (
							<p className='py-4 text-center text-ca-red'>
								{getApiErrorMessage(loadError, "Hodimlarni yuklab bo'lmadi")}
							</p>
						) : groups.length === 0 ? (
							<p className='py-4 text-center'>Bunday hodim topilmadi</p>
						) : (
							groups.map(([role, members]) => (
								<div key={role}>
									<div className='sticky top-0 z-10 bg-ca-silver-light px-1 pt-2.5 pb-1.5 font-semibold'>
										{ROLE_GROUPS[role] ?? members[0].role_name} ({members.length})
									</div>
									<div className='grid grid-cols-1 gap-1 sm:grid-cols-2 md:grid-cols-3'>
										{members.map((employee) => {
											const checked = selectedIds.includes(employee.id);
											return (
												<label
													key={employee.id}
													title={employee.name}
													className={cn(
														'flex min-w-0 cursor-pointer items-center gap-2 rounded-[3px] px-2 py-1.5 text-ca-heading',
														checked ? 'bg-ca-theme/15' : 'hover:bg-ca-muted',
													)}
												>
													<input
														type='checkbox'
														className='h-4 w-4 shrink-0 accent-ca-theme'
														checked={checked}
														disabled={assignMutation.isPending}
														onChange={() => toggle(employee.id)}
													/>
													<span className='min-w-0 flex-1 truncate'>{employee.name}</span>
													{!employee.is_connected && <span className='text-ca-orange'>Botsiz</span>}
												</label>
											);
										})}
									</div>
								</div>
							))
						)}
					</div>

					<div className='mt-3'>
						<div className='mb-1.5 font-semibold text-ca-heading'>Tanlangan: {selected.length}</div>
						<div className='flex max-h-28 min-h-8 flex-wrap items-center gap-1.5 overflow-auto'>
							{selected.map((e) => chip(e, false))}
							{removed.map((e) => chip(e, true))}
							{selected.length + removed.length === 0 && 'Hali hech kim tanlanmagan'}
						</div>
						{withoutBot > 0 && (
							<p className='mt-2 text-ca-orange'>
								{withoutBot} hodim botga ulanmagan: biriktiriladi, lekin rasm bormaydi.
							</p>
						)}
						{error && (
							<p role='alert' className='mt-2 text-ca-red'>
								{error}
							</p>
						)}
					</div>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' disabled={assignMutation.isPending} onClick={onClose}>
						Bekor qilish
					</Button>
					<Button
						type='button'
						variant='theme'
						loading={assignMutation.isPending}
						disabled={selected.length === 0 || !hasChanges}
						onClick={handleSave}
					>
						{isReassign ? 'Saqlash' : selected.length > 0 ? `Yuborish (${selected.length})` : 'Yuborish'}
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
