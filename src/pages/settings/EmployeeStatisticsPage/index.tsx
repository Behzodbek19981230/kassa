import { useMemo, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { useSearchParams } from 'react-router-dom';
import {
	FaBalanceScale,
	FaChartLine,
	FaCreditCard,
	FaDollarSign,
	FaMoneyBill,
	FaSearch,
	FaTimes,
	FaShoppingCart,
	FaUniversity,
} from 'react-icons/fa';
import { Button, Combobox, DatePicker, Skeleton } from '@/components/ui';
import type { ComboboxLoadParams, ComboboxLoadResult } from '@/components/ui/Combobox';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useEmployeeStatisticsQuery } from '@/services/employee-statistics/employee-statistics.queries';
import type {
	EmployeeStatisticsDebts,
	EmployeeStatisticsOrders,
	EmployeeStatisticsResponse,
	EmployeeStatisticsScope,
} from '@/services/employee-statistics/employee-statistics.types';
import { useUserInfoQuery } from '@/services/user/user.queries';
import { userService } from '@/services/user/user.service';
import { SYSTEM_USER_PARAMS, userFullName } from '@/services/user/user.types';
import { Card, ErrorState, FieldLabel, PageHeader } from '@/pages/settings/soldShared';
import { PERIOD_PRESETS, presetRange } from '@/pages/settings/SoldProductsPage/filters';

const SCOPES: { id: EmployeeStatisticsScope; label: string }[] = [
	{ id: 'all', label: 'Barcha mijoz buyurtmalari' },
	{ id: 'assigned', label: "O'ziga biriktirilgan mijoz buyurtmalari" },
];

const scopeLabel = (scope: EmployeeStatisticsScope) => SCOPES.find((s) => s.id === scope)?.label ?? scope;

/** The filter as kept in the URL: a reload or a shared link shows the same result. */
interface Form {
	employee: string;
	scope: EmployeeStatisticsScope;
	startDate: string;
	endDate: string;
}

function readForm(params: URLSearchParams): Form {
	return {
		employee: params.get('employee') ?? '',
		scope: params.get('scope') === 'assigned' ? 'assigned' : 'all',
		startDate: params.get('start_date') ?? '',
		endDate: params.get('end_date') ?? '',
	};
}

function writeForm(form: Form) {
	const params = new URLSearchParams();
	if (form.employee) params.set('employee', form.employee);
	params.set('scope', form.scope);
	if (form.startDate) params.set('start_date', form.startDate);
	if (form.endDate) params.set('end_date', form.endDate);
	return params;
}

const emptyForm = (): Form => ({ employee: '', scope: 'all', ...presetRange('month30') });

const isComplete = (form: Form) => Boolean(form.employee && form.startDate && form.endDate);

type FieldName = 'employee' | 'scope' | 'start_date' | 'end_date';
const FIELDS: FieldName[] = ['employee', 'scope', 'start_date', 'end_date'];

/** A 400 answer names the field it is about (`{"end_date": ["..."]}`): the message goes under that field. */
function readFieldErrors(error: unknown): Partial<Record<FieldName, string>> | null {
	if (!isAxiosError(error) || error.response?.status !== 400) return null;
	const data = error.response.data as Record<string, unknown> | undefined;
	if (!data || typeof data !== 'object') return null;
	const result: Partial<Record<FieldName, string>> = {};
	for (const field of FIELDS) {
		const value = data[field];
		const message = Array.isArray(value) ? value[0] : value;
		if (typeof message === 'string' && message) result[field] = message;
	}
	return Object.keys(result).length ? result : null;
}

async function loadEmployees({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> {
	const result = await userService.list({ ...SYSTEM_USER_PARAMS, search: search || undefined, page, limit: 20 });
	return {
		options: result.results.map((u) => ({ value: String(u.id), label: userFullName(u) })),
		hasMore: result.pagination.currentPage < result.pagination.lastPage,
	};
}

/** "Hodim statistikasi": an employee's orders and accepted debt payments over a period, as totals. */
export default function EmployeeStatisticsPage() {
	const { data: userInfo } = useUserInfoQuery();
	const { canViewAllEmployeeStatistics, currentUserId } = usePermissions();
	const [searchParams, setSearchParams] = useSearchParams();
	const applied = useMemo(() => readForm(searchParams), [searchParams]);
	const [draft, setDraft] = useState<Form>(() =>
		applied.startDate || applied.endDate ? applied : { ...applied, ...presetRange('month30') },
	);
	const [employeeLabel, setEmployeeLabel] = useState('');

	// Roles other than Super Admin, Admin and Manager may only see their own statistics: the field is theirs, locked.
	const ownName = userInfo ? userFullName(userInfo) : '';
	const form: Form =
		canViewAllEmployeeStatistics || currentUserId == null ? draft : { ...draft, employee: String(currentUserId) };

	const searched = isComplete(applied);
	const query = useEmployeeStatisticsQuery(
		searched
			? {
					employee: Number(applied.employee),
					scope: applied.scope,
					start_date: applied.startDate,
					end_date: applied.endDate,
				}
			: null,
	);
	const fieldErrors = query.isError ? readFieldErrors(query.error) : null;

	const activePreset = PERIOD_PRESETS.find((p) => {
		const range = presetRange(p.id);
		return range.startDate === form.startDate && range.endDate === form.endDate;
	})?.id;

	// After a reload only the id is in the URL; the name comes back with the result.
	const selectedLabel =
		employeeLabel ||
		(query.data && String(query.data.filters.employee.id) === form.employee ? query.data.filters.employee.name : '');

	const isPristine = !searched && writeForm(draft).toString() === writeForm(emptyForm()).toString();

	/** Back to the opening state: no employee, all clients, last 30 days, no result. */
	function reset() {
		setDraft(emptyForm());
		setEmployeeLabel('');
		setSearchParams(new URLSearchParams());
	}

	function search() {
		setSearchParams(writeForm(form));
		// Pressing "Qidirish" again on the same filter asks again (new orders may have come in).
		if (searched && writeForm(form).toString() === writeForm(applied).toString()) void query.refetch();
	}

	return (
		<div>
			<PageHeader
				title='Hodim statistikasi'
				subtitle="Hodim va periodni tanlang — buyurtmalar va qarz to'lovlari jami chiqadi"
			/>

			<Card className='mb-4 p-4'>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (isComplete(form)) search();
					}}
				>
					<div className='flex flex-wrap items-start gap-x-3 gap-y-3'>
						<label className='w-full sm:w-[calc(25%-9px)] sm:min-w-[260px]'>
							<FieldLabel>Hodim</FieldLabel>
							{canViewAllEmployeeStatistics ? (
								<Combobox
									value={form.employee}
									onChange={(value, option) => {
										setDraft((f) => ({ ...f, employee: value }));
										setEmployeeLabel(option?.label ?? '');
									}}
									loadOptions={loadEmployees}
									selectedLabel={selectedLabel}
									placeholder='Hodim tanlang'
									searchPlaceholder='Qidirish...'
								/>
							) : (
								<Combobox
									value={form.employee}
									options={form.employee ? [{ value: form.employee, label: ownName }] : []}
									placeholder={ownName || 'Yuklanmoqda...'}
									disabled
								/>
							)}
							<FieldError message={fieldErrors?.employee} />
						</label>
						<div>
							<FieldLabel>Buyurtmalar</FieldLabel>
							<Chips
								label='Buyurtmalar'
								items={SCOPES}
								active={form.scope}
								onSelect={(scope) => setDraft((f) => ({ ...f, scope }))}
							/>
							<FieldError message={fieldErrors?.scope} />
						</div>
					</div>

					<div className='mt-3 flex flex-wrap items-start gap-3'>
						<div>
							<FieldLabel>Period</FieldLabel>
							<Chips
								label='Period'
								items={PERIOD_PRESETS}
								active={activePreset}
								onSelect={(preset) => setDraft((f) => ({ ...f, ...presetRange(preset) }))}
							/>
						</div>
						<label className='w-36'>
							<FieldLabel>Boshlanish sana</FieldLabel>
							<DatePicker value={form.startDate} onChange={(v) => setDraft((f) => ({ ...f, startDate: v }))} />
							<FieldError message={fieldErrors?.start_date} />
						</label>
						<label className='w-36'>
							<FieldLabel>Tugash sana</FieldLabel>
							<DatePicker value={form.endDate} onChange={(v) => setDraft((f) => ({ ...f, endDate: v }))} />
							<FieldError message={fieldErrors?.end_date} />
						</label>
						<div className='flex w-full gap-2 self-end sm:ml-auto sm:w-auto'>
							<Button
								type='button'
								variant='white'
								size='sm'
								className='flex-1 sm:flex-none'
								disabled={isPristine}
								onClick={reset}
							>
								<FaTimes className='mr-1.5' /> Tozalash
							</Button>
							<Button
								type='submit'
								variant='theme'
								size='sm'
								className='flex-1 sm:flex-none'
								disabled={!isComplete(form)}
								loading={query.isFetching}
							>
								{!query.isFetching && <FaSearch className='mr-1.5' />} Qidirish
							</Button>
						</div>
					</div>
				</form>
			</Card>

			{!searched ? (
				<div className='flex items-center gap-3 rounded-lg border border-dashed border-ca-border px-4 py-3.5 text-sm text-ca-text'>
					<FaChartLine className='shrink-0 text-base text-ca-theme' />
					Hodimni tanlab "Qidirish" ni bosing.
				</div>
			) : query.isLoading ? (
				<div className='mt-[22px] space-y-7'>
					<Skeleton className='h-[150px] rounded-lg' />
					<Skeleton className='h-[150px] rounded-lg' />
				</div>
			) : query.isError ? (
				fieldErrors ? null : (
					<ErrorState>{getApiErrorMessage(query.error, "Ma'lumotni yuklab bo'lmadi")}</ErrorState>
				)
			) : query.data ? (
				<Results data={query.data} />
			) : null}
		</div>
	);
}

function FieldError({ message }: { message?: string }) {
	if (!message) return null;
	return <span className='mt-1 block text-[11px] text-ca-red'>{message}</span>;
}

function Chips<T extends string>({
	label,
	items,
	active,
	onSelect,
}: {
	label: string;
	items: { id: T; label: string }[];
	active: T | undefined;
	onSelect: (id: T) => void;
}) {
	return (
		<div role='group' aria-label={label} className='flex flex-wrap gap-1'>
			{items.map((item) => (
				<button
					key={item.id}
					type='button'
					aria-pressed={active === item.id}
					onClick={() => onSelect(item.id)}
					className={cn(
						'h-[30px] rounded-full border px-3 text-xs font-medium transition-colors',
						active === item.id
							? 'border-ca-theme bg-ca-theme/10 text-ca-theme'
							: 'border-ca-border text-ca-heading hover:bg-ca-silver',
					)}
				>
					{item.label}
				</button>
			))}
		</div>
	);
}

// ---- Results ----

/** Orders are green, paid debts red, in both themes (dark values from the design). */
const TONES = {
	green: {
		head: 'bg-[#17694a]',
		body: 'bg-[#f1faf5] dark:bg-[#122b2a]',
		pay: 'bg-[#e5f4eb] dark:bg-[#0e2324]',
		line: 'border-[#bfe3cf] dark:border-[#235c48]',
		gap: 'bg-[#bfe3cf] dark:bg-[#235c48]',
		accent: 'text-[#15803d] dark:text-[#3ddc84]',
	},
	red: {
		head: 'bg-[#9b2c38]',
		body: 'bg-[#fdf4f5] dark:bg-[#2d1a28]',
		pay: 'bg-[#fae8ea] dark:bg-[#241523]',
		line: 'border-[#efc5ca] dark:border-[#693040]',
		gap: 'bg-[#efc5ca] dark:bg-[#693040]',
		accent: 'text-[#c53030] dark:text-[#ff8080]',
	},
} as const;
type Tone = (typeof TONES)[keyof typeof TONES];

function Results({ data }: { data: EmployeeStatisticsResponse }) {
	const { filters, orders, debts } = data;
	return (
		<>
			<div className='mt-[22px] mb-3 flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5'>
				<h2 className='text-base font-semibold text-ca-heading'>{filters.employee.name}</h2>
				<span className='text-xs text-ca-text'>
					{scopeLabel(filters.scope)}, {formatDate(filters.start_date)} – {formatDate(filters.end_date)}
				</span>
			</div>
			<OrdersBlock orders={orders} />
			<DebtsBlock debts={debts} />
		</>
	);
}

function OrdersBlock({ orders }: { orders: EmployeeStatisticsOrders }) {
	const tone = TONES.green;
	return (
		<Block tone={tone} icon={<FaShoppingCart />} title='Buyurtmalar'>
			<MainRow tone={tone} wide>
				<Stat tone={tone} label='Buyurtmalar soni' value={formatNumber(orders.count)} />
				<Stat tone={tone} label='Mijozlar soni' value={formatNumber(orders.client_count)} />
				<Stat tone={tone} label='Jami buyurtma summasi' value={<Dollar value={orders.total_sum} />} />
				<Stat tone={tone} label="Jami to'langan summa" value={<Dollar value={orders.paid_total} />} accent />
				<Stat
					tone={tone}
					label='Foyda'
					value={<Dollar value={orders.profit_total} />}
					className='col-span-2 lg:col-span-1'
					valueClassName={Number(orders.profit_total) < 0 ? 'text-ca-red' : undefined}
				/>
			</MainRow>
			<PayRow tone={tone} totals={orders} />
		</Block>
	);
}

function DebtsBlock({ debts }: { debts: EmployeeStatisticsDebts }) {
	const tone = TONES.red;
	return (
		<Block tone={tone} icon={<FaBalanceScale />} title="To'langan qarzlar">
			<MainRow tone={tone}>
				<Stat tone={tone} label="Qarz to'lovlari soni" value={formatNumber(debts.count)} />
				<Stat tone={tone} label='Mijozlar soni' value={formatNumber(debts.client_count)} />
				<Stat
					tone={tone}
					label="Jami to'langan qarz"
					value={<Dollar value={debts.paid_total} />}
					accent
					className='col-span-2'
				/>
			</MainRow>
			<PayRow tone={tone} totals={debts} />
		</Block>
	);
}

function Block({ tone, icon, title, children }: { tone: Tone; icon: ReactNode; title: string; children: ReactNode }) {
	return (
		<section className={cn('mb-7 overflow-hidden rounded-lg border', tone.line)}>
			<h3 className={cn('flex items-center gap-2.5 px-4 py-3 text-base font-semibold text-white', tone.head)}>
				{icon}
				{title}
			</h3>
			{children}
		</section>
	);
}

/** Cells sit on a 1px gap over the border colour, so the dividers stay right in 2 and in 4 columns. */
/** `wide`: 5 cells (orders, with "Foyda") instead of 4. */
function MainRow({ tone, wide, children }: { tone: Tone; wide?: boolean; children: ReactNode }) {
	return (
		<div
			className={cn(
				'grid grid-cols-2 gap-px border-t',
				wide ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
				tone.gap,
				tone.line,
			)}
		>
			{children}
		</div>
	);
}

function PayRow({
	tone,
	totals,
}: {
	tone: Tone;
	totals: Pick<EmployeeStatisticsOrders, 'paid_dollar' | 'paid_card' | 'paid_transfer' | 'paid_som'>;
}) {
	const items = [
		{ icon: <FaDollarSign />, label: 'Summa dollar', value: <Dollar value={totals.paid_dollar} /> },
		{ icon: <FaCreditCard />, label: 'Summa karta', value: <Som value={totals.paid_card} /> },
		{ icon: <FaUniversity />, label: 'Summa transfer', value: <Som value={totals.paid_transfer} /> },
		{ icon: <FaMoneyBill />, label: "Summa so'm", value: <Som value={totals.paid_som} /> },
	];
	return (
		<div className={cn('grid grid-cols-2 gap-px border-t lg:grid-cols-4', tone.gap, tone.line)}>
			{items.map((item) => (
				<div key={item.label} className={cn('min-w-0 p-4', tone.pay)}>
					<span className='flex items-center gap-1.5 text-xs text-ca-text'>
						<span className={cn('w-4 shrink-0 text-center', tone.accent)}>{item.icon}</span>
						{item.label}
					</span>
					<b className='mt-0.5 block truncate text-[15px] font-semibold text-ca-heading tabular-nums lg:text-[17px]'>
						{item.value}
					</b>
				</div>
			))}
		</div>
	);
}

function Stat({
	tone,
	label,
	value,
	accent,
	className,
	valueClassName,
}: {
	tone: Tone;
	label: string;
	value: ReactNode;
	accent?: boolean;
	className?: string;
	valueClassName?: string;
}) {
	return (
		<div className={cn('min-w-0 p-4', tone.body, className)}>
			<span className='block text-xs text-ca-text'>{label}</span>
			<b
				className={cn(
					'block truncate text-xl leading-snug font-semibold tabular-nums lg:text-[26px]',
					accent ? tone.accent : 'text-ca-heading',
					valueClassName,
				)}
			>
				{value}
			</b>
		</div>
	);
}

function Unit({ children }: { children: ReactNode }) {
	return <small className='ml-1 text-[0.62em] font-normal text-ca-text'>{children}</small>;
}

/** Dollar amounts keep their 2 decimals ("0.00 $" when there is nothing). */
function Dollar({ value }: { value: string }) {
	return (
		<>
			{formatNumber(value || 0, 2)}
			<Unit>$</Unit>
		</>
	);
}

/** So'm amounts are shown without decimals. */
function Som({ value }: { value: string }) {
	return (
		<>
			{formatNumber(value || 0, 0)}
			<Unit>so'm</Unit>
		</>
	);
}
