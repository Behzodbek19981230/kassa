import { createColumnHelper, type PaginationState } from '@tanstack/react-table';
import { useState } from 'react';
import { FaDollarSign, FaExclamationTriangle, FaFileExcel, FaFilePdf, FaSyncAlt, FaUserClock } from 'react-icons/fa';
import {
	Button,
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	DataTable,
	Input,
	Panel,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	useNotification,
} from '@/components/ui';
import { downloadBlob, loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { getApiErrorMessage, getApiErrorMessageAsync } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import StatCard from '@/pages/TwoStageImport/components/StatCard';
import { clientService } from '@/services/client/client.service';
import { useClientDebtorListQuery } from '@/services/client-debtor/client-debtor.queries';
import { clientDebtorService } from '@/services/client-debtor/client-debtor.service';
import type { ClientDebtor, ClientDebtorFilterParams } from '@/services/client-debtor/client-debtor.types';
import { CLIENT_TYPE_OPTIONS, type ClientType } from '@/services/client/client.types';
import { userService } from '@/services/user/user.service';
import { SYSTEM_USER_PARAMS } from '@/services/user/user.types';

const ALL = 'all';
const NO_WORKER = 'none';

const columnHelper = createColumnHelper<ClientDebtor>();

/** "1 000." -> "1000"; an empty or unfinished value means no filter. */
function toMinDebt(value: string) {
	const digits = value.replace(/\s/g, '');
	const amount = Number(digits);
	return digits && Number.isFinite(amount) ? String(amount) : undefined;
}

function formatDate(value: string | null) {
	if (!value) return '';
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return value;
	return d.toLocaleDateString('ru-RU');
}

export default function ClientDebtorPage() {
	const { notify } = useNotification();
	// Manager sees the list without the total debt card and the exports.
	// PDF / Excel export and the total debt sum stay Super Admin only (Manager / Admin get a read-only view).
	const { isSuperAdmin } = usePermissions();
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 100 });
	const [type, setType] = useState('');
	const [client, setClient] = useState('');
	const [worker, setWorker] = useState('');
	const [minDebt, setMinDebt] = useState('');
	const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
	const debouncedMinDebt = useDebouncedValue(minDebt);

	const filterParams: ClientDebtorFilterParams = {
		type: (type || undefined) as ClientType | undefined,
		client: client ? Number(client) : undefined,
		worker_user: worker ? (worker === NO_WORKER ? NO_WORKER : Number(worker)) : undefined,
		min_debt: toMinDebt(debouncedMinDebt),
	};
	const hasFilters = Boolean(type || client || worker || minDebt);

	const { data, isLoading, isFetching, isError, error, refetch } = useClientDebtorListQuery({
		...filterParams,
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
	});

	const paginationMeta = data?.pagination;
	const summary = data?.summary;

	const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await clientService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const loadWorkerOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await userService.list({ ...SYSTEM_USER_PARAMS, search: search || undefined, page, limit: 20 });
		const options = result.results.map((u) => ({
			value: String(u.id),
			label: `${u.last_name} ${u.first_name}`.trim() || u.username,
		}));
		if (page === 1 && !search) options.unshift({ value: NO_WORKER, label: "Mas'ul hodimi yo'q" });
		return { options, hasMore: result.pagination.currentPage < result.pagination.lastPage };
	};

	function resetPage() {
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}

	function handleClear() {
		setType('');
		setClient('');
		setWorker('');
		setMinDebt('');
		resetPage();
	}

	async function handleExportPdf() {
		const tab = openPendingTab();
		setExporting('pdf');
		try {
			const blob = await clientDebtorService.pdf({ ...filterParams, min_debt: toMinDebt(minDebt) });
			loadBlobIntoTab(blob, tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
		} finally {
			setExporting(null);
		}
	}

	async function handleExportExcel() {
		setExporting('excel');
		try {
			const blob = await clientDebtorService.excel({ ...filterParams, min_debt: toMinDebt(minDebt) });
			downloadBlob(blob, 'qarzdorlar.xlsx');
		} catch (err) {
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "Excel yuklab bo'lmadi") });
		} finally {
			setExporting(null);
		}
	}

	const columns = [
		columnHelper.display({
			id: 'index',
			header: '#',
			size: 50,
			cell: ({ row }) => pagination.pageIndex * pagination.pageSize + row.index + 1,
		}),
		columnHelper.accessor('fio', {
			header: 'FIO',
			cell: (info) => <span className='font-semibold text-ca-theme'>{info.getValue()}</span>,
		}),
		columnHelper.accessor('type_name', { header: 'Mijoz turi', size: 180 }),
		columnHelper.accessor('total_debt', {
			header: 'Qarzi ($)',
			size: 150,
			cell: (info) => <span className='font-bold text-ca-red'>{formatNumber(info.getValue(), 2)}</span>,
		}),
		columnHelper.accessor('worker_user_name', { header: "Mas'ul hodim", size: 180 }),
		columnHelper.accessor('last_order_date', {
			header: 'Oxirgi buyurtma sanasi',
			size: 170,
			cell: (info) => <span className='text-ca-orange'>{formatDate(info.getValue())}</span>,
		}),
	];

	return (
		<Panel
			title="Qarzdorlar ro'yxati"
			actions={
				isSuperAdmin && (
					<>
						<Button type='button' variant='success' size='sm' disabled={exporting !== null} onClick={handleExportExcel}>
							<FaFileExcel className='mr-1.5' /> {exporting === 'excel' ? 'Yuklanmoqda...' : 'Excel Export qilish'}
						</Button>
						<Button type='button' variant='warning' size='sm' disabled={exporting !== null} onClick={handleExportPdf}>
							<FaFilePdf className='mr-1.5' /> {exporting === 'pdf' ? 'Yuklanmoqda...' : 'PDF Export qilish'}
						</Button>
					</>
				)
			}
			onReload={() => refetch()}
		>
			<div className='mb-4 flex flex-wrap items-end gap-2'>
				<div className='w-full sm:w-64'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Mijoz turi:</label>
					<Select
						value={type || ALL}
						onValueChange={(v) => {
							setType(v === ALL ? '' : v);
							resetPage();
						}}
					>
						<SelectTrigger>
							<SelectValue placeholder='Mijoz turini tanlang' />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>Barchasi</SelectItem>
							{CLIENT_TYPE_OPTIONS.map((o) => (
								<SelectItem key={o.value} value={o.value}>
									{o.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className='w-full sm:w-72'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Mijozni tanlang:</label>
					<Combobox
						clearable
						value={client}
						onChange={(v) => {
							setClient(v);
							resetPage();
						}}
						loadOptions={loadClientOptions}
						placeholder='Mijozni tanlang'
						searchPlaceholder='Qidirish...'
					/>
				</div>
				<div className='w-full sm:w-64'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Mas'ul hodim:</label>
					<Combobox
						clearable
						value={worker}
						onChange={(v) => {
							setWorker(v);
							resetPage();
						}}
						loadOptions={loadWorkerOptions}
						placeholder="Mas'ul hodimni tanlang"
						searchPlaceholder='Qidirish...'
					/>
				</div>
				<div className='w-full sm:w-48'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Summadan katta ($):</label>
					<Input
						inputMode='decimal'
						value={minDebt}
						onChange={(e) => {
							// The API rejects a comma, so it is typed as a dot.
							const next = e.target.value.replace(/,/g, '.');
							if (!/^[\d\s]*\.?\d*$/.test(next)) return;
							setMinDebt(next);
							resetPage();
						}}
						placeholder='Masalan: 1000'
					/>
				</div>
				<Button type='button' variant='white' size='sm' disabled={!hasFilters} onClick={handleClear}>
					<FaSyncAlt className='mr-1.5' /> Filterni tozalash
				</Button>
			</div>

			<div className='-mx-2.5 flex flex-wrap'>
				<StatCard
					icon={<FaUserClock />}
					label='Jami qarzdorlar soni'
					value={formatNumber(summary?.debtor_count ?? 0)}
				/>
				{isSuperAdmin && (
					<StatCard
						icon={<FaDollarSign />}
						label='Jami qarz summasi ($)'
						value={<span className='text-ca-red'>{formatNumber(summary?.total_debt ?? 0, 2)}</span>}
						accent='danger'
					/>
				)}
			</div>

			<DataTable
				columns={columns}
				data={data?.results ?? []}
				manualPagination
				pageCount={paginationMeta?.lastPage ?? -1}
				totalRows={paginationMeta?.total}
				pagination={pagination}
				onPaginationChange={setPagination}
				enablePagination
				enableSorting={false}
				enableGlobalFilter={false}
				enableColumnFilters={false}
				enableColumnVisibility
				columnVisibilityKey='client-debtors'
				enableStriping
				isLoading={isLoading || isFetching}
				emptyMessage={isError ? getApiErrorMessage(error, 'Xatolik yuz berdi') : "Ma'lumot topilmadi"}
				emptyIcon={isError ? <FaExclamationTriangle className='text-4xl text-ca-red' /> : undefined}
			/>
		</Panel>
	);
}
