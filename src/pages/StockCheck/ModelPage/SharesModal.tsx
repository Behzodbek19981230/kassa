import { type KeyboardEvent, useRef, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import {
	Button,
	Combobox,
	Input,
	PriceInput,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	FixedTable,
	TableBody,
	TableHeader,
	TableRow,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { FormError, Td, Th, TOTAL_ROW_CLASS } from '@/pages/Logistics/components/shared';
import { FIRM_LABEL, formatSum } from '@/pages/StockCheck/options';
import { useCheckEmployeesQuery, useSaveCheckItemMutation } from '@/services/stock-check/stock-check.queries';
import type { CheckItem } from '@/services/stock-check/stock-check.types';

/** Tanlangan, soni, asl narxda, olib tashlash */
const COLUMN_WIDTHS = [150, 110, 110, 46];

interface Person {
	/** null: the firm. */
	user: number | null;
	name: string;
	role: string;
	phone: string;
	canSelect: boolean;
}

interface Picked extends Pick<Person, 'user' | 'name' | 'role'> {
	/** As typed. */
	count: string;
}

const FIRM: Person = { user: null, name: FIRM_LABEL, role: '', phone: '', canSelect: true };

interface SharesModalProps {
	checkId: number;
	brand: number;
	item: CheckItem;
	onClose: () => void;
}

/** "Kim zimmasida": splits a shortage between the firm and any number of employees. */
export default function SharesModal({ checkId, brand, item, onClose }: SharesModalProps) {
	const mutation = useSaveCheckItemMutation(checkId, brand, item.sklad_product);
	const searchRef = useRef<HTMLInputElement>(null);
	const [picked, setPicked] = useState<Picked[]>(() =>
		item.shares.map(({ user, name, count }) => ({
			user,
			name: user === null ? FIRM_LABEL : name,
			role: '',
			count: String(count),
		})),
	);
	const [search, setSearch] = useState('');
	const [role, setRole] = useState('');
	const [formError, setFormError] = useState('');

	const shortage = Math.abs(item.diff ?? 0);
	const divided = picked.reduce((sum, person) => sum + Number(person.count), 0);

	const debouncedSearch = useDebouncedValue(search.trim(), 300);
	const query = useCheckEmployeesQuery({ search: debouncedSearch || undefined, role: Number(role) || undefined });
	const isSettled = debouncedSearch === search.trim() && !query.isPlaceholderData && !query.isLoading;
	const [firstPage] = query.data?.pages ?? [];
	const isFiltered = debouncedSearch !== '' || role !== '';

	const employees = [
		...(isFiltered ? [] : (firstPage?.recent ?? [])),
		...(query.data?.pages.flatMap((page) => page.results) ?? []),
	];
	const people: Person[] = [
		...(isFiltered ? [] : [FIRM]),
		// The recent ones come first, and once.
		...[...new Map(employees.map((employee) => [employee.id, employee])).values()].map((employee) => ({
			user: employee.id,
			name: employee.name,
			role: employee.role_name,
			phone: employee.phone,
			canSelect: employee.can_select,
		})),
	].filter((person) => !picked.some(({ user }) => user === person.user));

	/** The first one takes the whole shortage, the next ones what is left of it. */
	function pick({ user, name, role: roleName }: Person) {
		setFormError('');
		const rest = shortage - divided;
		setPicked([...picked, { user, name, role: roleName, count: rest > 0 ? String(rest) : '' }]);
		setSearch('');
		searchRef.current?.focus();
	}

	function setCount(user: number | null, value: string) {
		if (!/^\d{0,7}$/.test(value)) return;
		setPicked(picked.map((person) => (person.user === user ? { ...person, count: value } : person)));
	}

	function divideEqually() {
		const base = Math.floor(shortage / picked.length);
		const extra = shortage % picked.length;
		setPicked(picked.map((person, index) => ({ ...person, count: String(base + (index < extra ? 1 : 0)) })));
	}

	function handleSearchKeyDown(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		const first = isSettled ? people.find((person) => person.canSelect) : undefined;
		if (first) pick(first);
	}

	async function handleSave() {
		if (picked.length === 0) return setFormError('Kim zimmasida ekanini tanlang');
		const empty = picked.find((person) => !Number(person.count));
		if (empty) return setFormError(`${empty.name}: sonini kiriting yoki olib tashlang`);
		if (divided !== shortage) {
			return setFormError(`Jami ${formatNumber(shortage)} ta bo'lishi kerak, hozir ${formatNumber(divided)} ta`);
		}
		setFormError('');
		try {
			await mutation.mutateAsync({ shares: picked.map(({ user, count }) => ({ user, count: Number(count) })) });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
			<ModalContent
				className='max-w-[700px]'
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					searchRef.current?.focus();
				}}
			>
				<ModalHeader>
					<ModalTitle>
						{item.name} {item.size}: kamomad kim zimmasida, {formatNumber(shortage)} ta
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormError message={formError} />
					{picked.length > 0 && (
						<div className='mb-3 overflow-x-auto'>
							<FixedTable widths={COLUMN_WIDTHS}>
								<TableHeader>
									<TableRow>
										<Th>Tanlangan</Th>
										<Th num>Soni</Th>
										<Th num>Asl narxda</Th>
										<Th />
									</TableRow>
								</TableHeader>
								<TableBody>
									{picked.map((person) => (
										<TableRow key={person.user ?? 'firm'}>
											<Td strong>
												{person.name} <span className='font-normal text-ca-text'>{person.role}</span>
											</Td>
											<Td num className='py-1.5'>
												<PriceInput
													inputMode='numeric'
													decimals={0}
													maxIntegerDigits={7}
													className='text-right font-semibold'
													aria-label={`${person.name}: soni`}
													value={person.count}
													onChange={(value) => setCount(person.user, value.replace('.', ''))}
												/>
											</Td>
											<Td num>{formatSum(Number(person.count) * item.price)}</Td>
											<Td num className='py-1.5'>
												<Button
													type='button'
													variant='white'
													size='icon'
													aria-label={`${person.name}: olib tashlash`}
													onClick={() => setPicked(picked.filter(({ user }) => user !== person.user))}
												>
													<FaTimes />
												</Button>
											</Td>
										</TableRow>
									))}
									<TableRow className={TOTAL_ROW_CLASS}>
										<Td>Bo'lindi</Td>
										<Td num>
											{formatNumber(divided)} / {formatNumber(shortage)}
										</Td>
										<Td num>{formatSum(divided * item.price)}</Td>
										<Td />
									</TableRow>
								</TableBody>
							</FixedTable>
							{picked.length > 1 && (
								<div className='mt-2 text-right'>
									<Button type='button' variant='white' onClick={divideEqually}>
										Teng bo'lish
									</Button>
								</div>
							)}
						</div>
					)}

					<div className='mb-2 grid gap-2 sm:grid-cols-[1fr_180px]'>
						<Input
							ref={searchRef}
							aria-label='Hodim qidirish'
							placeholder='Ism yoki telefon'
							autoComplete='off'
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							onKeyDown={handleSearchKeyDown}
						/>
						<Combobox
							value={role}
							onChange={setRole}
							options={(firstPage?.roles ?? []).map(({ id, name }) => ({ value: String(id), label: name }))}
							placeholder='Barcha rollar'
							clearable
						/>
					</div>
					<div className='h-64 overflow-y-auto rounded-[3px] border border-ca-border'>
						{people.map((person) => (
							<button
								key={person.user ?? 'firm'}
								type='button'
								disabled={!person.canSelect}
								className='grid w-full grid-cols-[1fr_110px_130px] gap-2 border-b border-ca-border px-3 py-2 text-left hover:bg-ca-muted disabled:cursor-not-allowed disabled:opacity-50'
								onClick={() => pick(person)}
							>
								<span className='font-semibold text-ca-heading'>{person.name}</span>
								<span>{person.role}</span>
								<span>{person.canSelect ? person.phone : "oyligi yo'q"}</span>
							</button>
						))}
						{people.length === 0 && !isSettled && <p className='p-3'>Yuklanmoqda...</p>}
						{query.isError && (
							<p className='p-3 text-ca-red'>{getApiErrorMessage(query.error, "Hodimlarni yuklab bo'lmadi")}</p>
						)}
						{query.isSuccess && isSettled && people.length === 0 && <p className='p-3'>Hodim topilmadi</p>}
						{query.hasNextPage && (
							<div className='p-2 text-center'>
								<Button
									type='button'
									variant='white'
									loading={query.isFetchingNextPage}
									onClick={() => void query.fetchNextPage()}
								>
									Yana ko'rsatish
								</Button>
							</div>
						)}
					</div>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' disabled={mutation.isPending} onClick={onClose}>
						Bekor qilish
					</Button>
					<Button type='button' variant='success' loading={mutation.isPending} onClick={handleSave}>
						Saqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
