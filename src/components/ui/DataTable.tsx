import {
	flexRender,
	getCoreRowModel,
	getExpandedRowModel,
	getFilteredRowModel,
	getPaginationRowModel,
	getSortedRowModel,
	useReactTable,
	type Cell,
	type ColumnDef,
	type ColumnFiltersState,
	type ExpandedState,
	type OnChangeFn,
	type PaginationState,
	type RowData,
	type RowSelectionState,
	type SortingState,
	type Updater,
	type VisibilityState,
} from '@tanstack/react-table';

declare module '@tanstack/react-table' {
	interface ColumnMeta<TData extends RowData, TValue> {
		align?: 'left' | 'center' | 'right';
		filterVariant?: 'text' | 'select';
		/** Static option list for a `select` filter, filtered client-side as the user types. */
		filterOptions?: ComboboxOption[];
		/** Loads options from an API for a `select` filter (searchable, paginated). Takes precedence over `filterOptions`. */
		filterLoadOptions?: (params: ComboboxLoadParams) => Promise<ComboboxLoadResult>;
		/** Resolves the label for the current filter value when it isn't among the loaded options yet. */
		filterSelectedLabel?: (value: string) => string | undefined;
		filterPlaceholder?: string;
		/** Disables the column's filter input, e.g. until a filter it depends on is set. */
		filterDisabled?: boolean;
		/**
		 * Computes a grouping key per row for this column. Consecutive rows (in
		 * current render order) sharing the same key have their cells merged into
		 * one, spanning all their rows via the `rowSpan` attribute.
		 */
		rowSpanGroupKey?: (row: TData) => unknown;
		/** Excludes this column's cells from the background applied by `getRowClassName`. */
		excludeRowHighlight?: boolean;
	}
}

const alignTextClass: Record<'left' | 'center' | 'right', string> = {
	left: 'text-left',
	center: 'text-center',
	right: 'text-right',
};

const alignJustifyClass: Record<'left' | 'center' | 'right', string> = {
	left: 'justify-start',
	center: 'justify-center',
	right: 'justify-end',
};
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
	FaChevronDown,
	FaChevronRight,
	FaColumns,
	FaCopy,
	FaFileCsv,
	FaFileExcel,
	FaFilePdf,
	FaPrint,
	FaSort,
	FaSortDown,
	FaSortUp,
} from 'react-icons/fa';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { formatIfIsoDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import {
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	type ComboboxOption,
} from '@/components/ui/Combobox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { PanelHeaderAction } from '@/components/ui/HeaderSlot';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { FcDeleteDatabase } from 'react-icons/fc';
import { useUserInfoQuery } from '@/services/user/user.queries';
import { useSaveUserColumnMutation, useUserColumnQuery } from '@/services/user-columns/user-columns.queries';

function resolveUpdater<T>(updater: Updater<T>, current: T): T {
	return typeof updater === 'function' ? (updater as (old: T) => T)(current) : updater;
}

/**
 * Renders a body cell through a component of stable type. `flexRender` mounts an inline `cell: () => …` as its own
 * component, and pages rebuild their columns on every render, so each page re-render (e.g. the tablet keyboard
 * opening) remounted every cell and dropped its state — closing a row's edit modal right after it opened.
 */
function BodyCell<TData>({ cell }: { cell: Cell<TData, unknown> }) {
	const render = cell.column.columnDef.cell;
	const context = cell.getContext();
	if (typeof render === 'function' && !render.prototype?.isReactComponent) {
		return <>{render(context)}</>;
	}
	return <>{flexRender(render, context)}</>;
}

/**
 * Returns, per row index, the `rowSpan` to render (0 meaning the cell is
 * absorbed into the preceding row's merged cell) for consecutive rows that
 * share the same `keyFn` result.
 */
function computeRowSpans<TData>(rows: { original: TData }[], keyFn: (row: TData) => unknown): number[] {
	const spans = new Array(rows.length).fill(1);
	let groupStart = 0;
	for (let i = 1; i <= rows.length; i++) {
		const endOfGroup = i === rows.length || keyFn(rows[i].original) !== keyFn(rows[groupStart].original);
		if (endOfGroup) {
			spans[groupStart] = i - groupStart;
			for (let j = groupStart + 1; j < i; j++) spans[j] = 0;
			groupStart = i;
		}
	}
	return spans;
}

interface DataTableProps<TData> {
	columns: ColumnDef<TData, any>[];
	data: TData[];
	searchPlaceholder?: string;
	pageSizeOptions?: number[];
	className?: string;
	enableSorting?: boolean;
	enableRowSelection?: boolean;
	enableStriping?: boolean;
	enableBordered?: boolean;
	enablePagination?: boolean;
	enableGlobalFilter?: boolean;
	enableColumnFilters?: boolean;
	enableColumnVisibility?: boolean;
	/**
	 * Unique key identifying this table for column-visibility persistence.
	 * When set together with `enableColumnVisibility`, shown/hidden columns
	 * are saved per-user via the `/user-columns/` API instead of resetting
	 * on every mount.
	 */
	columnVisibilityKey?: string;
	/**
	 * Keeps page, page size, search and column filters in the URL query string, so a refresh
	 * or a shared link restores them. Requires `columnVisibilityKey` (used to namespace the
	 * params so several tables on one page don't clash). Defaults to on.
	 */
	syncUrl?: boolean;
	enableColumnResizing?: boolean;
	enableExpanding?: boolean;
	enableExport?: boolean;
	enableExportPdf?: boolean;
	enableExportExcel?: boolean;
	/** Replaces the built-in client-side PDF/Excel export, e.g. with a server-generated file. */
	onExportPdf?: () => Promise<void> | void;
	onExportExcel?: () => Promise<void> | void;
	renderExpandedRow?: (row: TData) => ReactNode;
	/** Returns extra classes (e.g. a background color) applied to every cell of a row, based on its data. */
	getRowClassName?: (row: TData) => string | undefined;
	exportFileName?: string;
	emptyMessage?: ReactNode;
	emptyIcon?: ReactNode;
	isLoading?: boolean;
	skeletonRows?: number;
	/**
	 * Server-driven mode: pass these when `data` is only the current page's
	 * rows fetched from an API, so DataTable defers pagination/sorting/filtering
	 * to the parent instead of slicing `data` itself.
	 */
	manualPagination?: boolean;
	pageCount?: number;
	totalRows?: number;
	pagination?: PaginationState;
	onPaginationChange?: (pagination: PaginationState) => void;
	manualSorting?: boolean;
	sorting?: SortingState;
	onSortingChange?: (sorting: SortingState) => void;
	manualFiltering?: boolean;
	globalFilter?: string;
	onGlobalFilterChange?: (value: string) => void;
	columnFilters?: ColumnFiltersState;
	onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
}

export function DataTable<TData>({
	columns,
	data,
	searchPlaceholder = 'Qidirish...',
	pageSizeOptions = [10, 25, 50, 100, 200],
	className,
	enableSorting = true,
	enableRowSelection = false,
	enableStriping = true,
	enableBordered = true,
	enablePagination = true,
	enableGlobalFilter = true,
	enableColumnFilters = false,
	enableColumnVisibility = false,
	columnVisibilityKey,
	syncUrl = true,
	enableColumnResizing = false,
	enableExpanding = false,
	enableExport = false,
	enableExportPdf = false,
	enableExportExcel = false,
	onExportPdf,
	onExportExcel,
	renderExpandedRow,
	getRowClassName,
	exportFileName = 'table-export.csv',
	emptyMessage = "Ma'lumot topilmadi",
	emptyIcon = <FcDeleteDatabase className='text-4xl text-ca-border' />,
	isLoading = false,
	skeletonRows,
	manualPagination = false,
	pageCount,
	totalRows,
	pagination: controlledPagination,
	onPaginationChange: onControlledPaginationChange,
	manualSorting = false,
	sorting: controlledSorting,
	onSortingChange: onControlledSortingChange,
	manualFiltering = false,
	globalFilter: controlledGlobalFilter,
	onGlobalFilterChange: onControlledGlobalFilterChange,
	columnFilters: controlledColumnFilters,
	onColumnFiltersChange: onControlledColumnFiltersChange,
}: DataTableProps<TData>) {
	const [internalGlobalFilter, setInternalGlobalFilter] = useState('');
	const [internalColumnFilters, setInternalColumnFilters] = useState<ColumnFiltersState>([]);
	const [internalSorting, setInternalSorting] = useState<SortingState>([]);
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
	const [expanded, setExpanded] = useState<ExpandedState>({});
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
	const [isExporting, setIsExporting] = useState(false);
	const [internalPagination, setInternalPagination] = useState<PaginationState>({
		pageIndex: 0,
		pageSize: pageSizeOptions[0],
	});

	const globalFilter = controlledGlobalFilter ?? internalGlobalFilter;
	const sorting = controlledSorting ?? internalSorting;
	const pagination = controlledPagination ?? internalPagination;
	const columnFilters = controlledColumnFilters ?? internalColumnFilters;

	const handleGlobalFilterChange: OnChangeFn<string> = (updater) => {
		const next = resolveUpdater(updater, globalFilter);
		if (onControlledGlobalFilterChange) onControlledGlobalFilterChange(next);
		else setInternalGlobalFilter(next);
	};
	const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
		const next = resolveUpdater(updater, sorting);
		if (onControlledSortingChange) onControlledSortingChange(next);
		else setInternalSorting(next);
	};
	const handlePaginationChange: OnChangeFn<PaginationState> = (updater) => {
		const next = resolveUpdater(updater, pagination);
		if (onControlledPaginationChange) onControlledPaginationChange(next);
		else setInternalPagination(next);
	};
	const handleColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (updater) => {
		const next = resolveUpdater(updater, columnFilters);
		if (onControlledColumnFiltersChange) onControlledColumnFiltersChange(next);
		else setInternalColumnFilters(next);
	};

	// --- URL sync: page / page size / search / column filters live in the query string. ---
	const urlSyncEnabled = syncUrl && !!columnVisibilityKey;
	const urlPrefix = `${columnVisibilityKey ?? ''}_`;
	const [searchParams, setSearchParams] = useSearchParams();
	const [urlHydrated, setUrlHydrated] = useState(!urlSyncEnabled);
	const defaultPageSizeRef = useRef(pagination.pageSize);

	useEffect(() => {
		if (!urlSyncEnabled) return;
		const q = searchParams.get(`${urlPrefix}q`);
		const page = Number(searchParams.get(`${urlPrefix}page`));
		const size = Number(searchParams.get(`${urlPrefix}size`));
		const filters: ColumnFiltersState = [];
		searchParams.forEach((value, key) => {
			if (key.startsWith(`${urlPrefix}f_`)) filters.push({ id: key.slice(urlPrefix.length + 2), value });
		});
		// Filters and search first: parents reset the page index when they change.
		if (enableGlobalFilter && q) handleGlobalFilterChange(q);
		if (enableColumnFilters && filters.length) handleColumnFiltersChange(filters);
		if (enablePagination && (page > 1 || size > 0)) {
			handlePaginationChange({
				pageIndex: page > 1 ? page - 1 : 0,
				pageSize: size > 0 ? size : pagination.pageSize,
			});
		}
		setUrlHydrated(true);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const urlFiltersKey = JSON.stringify(columnFilters);
	useEffect(() => {
		if (!urlSyncEnabled || !urlHydrated) return;
		const next = new URLSearchParams(searchParams);
		const setOrDelete = (key: string, value: string | null) => {
			if (value) next.set(`${urlPrefix}${key}`, value);
			else next.delete(`${urlPrefix}${key}`);
		};
		setOrDelete('page', enablePagination && pagination.pageIndex > 0 ? String(pagination.pageIndex + 1) : null);
		setOrDelete(
			'size',
			enablePagination && pagination.pageSize !== defaultPageSizeRef.current ? String(pagination.pageSize) : null,
		);
		setOrDelete('q', enableGlobalFilter && globalFilter ? globalFilter : null);
		Array.from(next.keys())
			.filter((key) => key.startsWith(`${urlPrefix}f_`))
			.forEach((key) => next.delete(key));
		if (enableColumnFilters) {
			columnFilters.forEach((f) => {
				if (typeof f.value === 'string' && f.value) next.set(`${urlPrefix}f_${f.id}`, f.value);
			});
		}
		if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [urlHydrated, pagination.pageIndex, pagination.pageSize, globalFilter, urlFiltersKey]);

	const columnVisibilityPersistenceEnabled = enableColumnVisibility && !!columnVisibilityKey;
	const { data: currentUser } = useUserInfoQuery();
	const currentUserId = currentUser?.id ?? null;
	const { data: savedColumnVisibility } = useUserColumnQuery(
		columnVisibilityPersistenceEnabled ? currentUserId : null,
		columnVisibilityPersistenceEnabled ? (columnVisibilityKey as string) : '',
	);
	const saveColumnVisibilityMutation = useSaveUserColumnMutation();
	const columnVisibilityHydratedRef = useRef(false);
	const skipNextColumnVisibilitySaveRef = useRef(false);

	useEffect(() => {
		columnVisibilityHydratedRef.current = false;
	}, [columnVisibilityKey]);

	useEffect(() => {
		if (!columnVisibilityPersistenceEnabled || columnVisibilityHydratedRef.current) return;
		if (savedColumnVisibility === undefined) return;
		if (savedColumnVisibility?.text) {
			try {
				skipNextColumnVisibilitySaveRef.current = true;
				setColumnVisibility(JSON.parse(savedColumnVisibility.text));
			} catch {
				// ignore malformed saved column-visibility state
			}
		}
		columnVisibilityHydratedRef.current = true;
	}, [savedColumnVisibility, columnVisibilityPersistenceEnabled]);

	const table = useReactTable({
		data,
		columns,
		state: {
			globalFilter,
			columnFilters,
			pagination,
			sorting,
			rowSelection,
			expanded,
			columnVisibility,
		},
		onGlobalFilterChange: handleGlobalFilterChange,
		onColumnFiltersChange: handleColumnFiltersChange,
		onPaginationChange: handlePaginationChange,
		onSortingChange: handleSortingChange,
		onRowSelectionChange: setRowSelection,
		onExpandedChange: setExpanded,
		onColumnVisibilityChange: setColumnVisibility,
		getCoreRowModel: getCoreRowModel(),
		getFilteredRowModel: manualFiltering ? undefined : getFilteredRowModel(),
		getPaginationRowModel: enablePagination && !manualPagination ? getPaginationRowModel() : undefined,
		getSortedRowModel: enableSorting && !manualSorting ? getSortedRowModel() : undefined,
		getExpandedRowModel: enableExpanding ? getExpandedRowModel() : undefined,
		getRowCanExpand: enableExpanding ? () => true : undefined,
		enableRowSelection,
		enableColumnResizing,
		columnResizeMode: 'onChange',
		globalFilterFn: 'includesString',
		manualPagination,
		manualSorting,
		manualFiltering,
		pageCount: manualPagination ? (pageCount ?? -1) : undefined,
		// Columns without their own `cell` show ISO dates ("2026-05-01") in the app-wide "01.05.2026" format.
		defaultColumn: {
			cell: (info) => {
				const value = formatIfIsoDate(info.renderValue());
				return value == null ? null : String(value);
			},
		},
	});

	useEffect(() => {
		if (!columnVisibilityPersistenceEnabled || !columnVisibilityHydratedRef.current || currentUserId == null) {
			return;
		}
		if (skipNextColumnVisibilitySaveRef.current) {
			skipNextColumnVisibilitySaveRef.current = false;
			return;
		}
		const fullVisibility: Record<string, boolean> = {};
		table.getAllLeafColumns().forEach((col) => {
			if (!col.getCanHide()) return;
			fullVisibility[col.id] = columnVisibility[col.id] ?? true;
		});
		saveColumnVisibilityMutation.mutate({
			id: savedColumnVisibility?.id,
			payload: {
				user: currentUserId,
				key: columnVisibilityKey as string,
				text: JSON.stringify(fullVisibility),
			},
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [columnVisibility]);

	const { pageIndex, pageSize } = table.getState().pagination;
	const resolvedSkeletonRows = skeletonRows ?? pageSize;
	const filteredCount = table.getFilteredRowModel().rows.length;
	const totalCount = manualPagination ? (totalRows ?? data.length) : filteredCount;
	const start = totalCount === 0 ? 0 : pageIndex * pageSize + 1;
	const end = manualPagination
		? Math.min((pageIndex + 1) * pageSize, totalCount)
		: Math.min((pageIndex + 1) * pageSize, filteredCount);
	const selectedCount = Object.keys(rowSelection).length;

	const bodyRows = table.getRowModel().rows;
	const rowSpansByColumnId: Record<string, number[]> = {};
	table.getAllLeafColumns().forEach((col) => {
		const keyFn = col.columnDef.meta?.rowSpanGroupKey;
		if (keyFn) rowSpansByColumnId[col.id] = computeRowSpans(bodyRows, keyFn);
	});

	function getExportData() {
		const exportableColumns = table
			.getAllLeafColumns()
			.filter((col) => col.getIsVisible() && !['select', 'expand', 'actions'].includes(col.id));
		const headers = exportableColumns.map((col) =>
			typeof col.columnDef.header === 'string' ? col.columnDef.header : col.id,
		);
		const rows = table
			.getFilteredRowModel()
			.rows.map((row) => exportableColumns.map((col) => String(formatIfIsoDate(row.getValue(col.id)) ?? '')));
		return { headers, rows };
	}

	function handleCopy() {
		const { headers, rows } = getExportData();
		const text = [headers, ...rows].map((r) => r.join('\t')).join('\n');
		navigator.clipboard.writeText(text);
	}

	function handleExportCsv() {
		const { headers, rows } = getExportData();
		const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
		const csv = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = exportFileName;
		link.click();
		URL.revokeObjectURL(url);
	}

	function handlePrint() {
		const { headers, rows } = getExportData();
		const win = window.open('', '_blank');
		if (!win) return;
		win.document.write(`<!doctype html><html><head><title>Chop etish</title>
      <style>
        body { font-family: sans-serif; padding: 20px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: left; font-size: 12px; }
        th { background: #f4f6f7; }
      </style>
      </head><body>
      <table>
        <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      </body></html>`);
		win.document.close();
		win.focus();
		win.print();
	}

	function baseFileName() {
		return exportFileName.replace(/\.[^./]+$/, '');
	}

	async function handleExportPdf() {
		const tab = openPendingTab();
		const { headers, rows } = getExportData();
		const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
		const doc = new jsPDF();
		autoTable(doc, { head: [headers], body: rows });
		loadBlobIntoTab(doc.output('blob'), tab);
	}

	async function handleExportExcel() {
		const { headers, rows } = getExportData();
		const { Workbook } = await import('exceljs');
		const workbook = new Workbook();
		const worksheet = workbook.addWorksheet('Sheet1');
		worksheet.addRow(headers);
		rows.forEach((row) => worksheet.addRow(row));
		const buffer = await workbook.xlsx.writeBuffer();
		const blob = new Blob([buffer], {
			type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = `${baseFileName()}.xlsx`;
		link.click();
		URL.revokeObjectURL(url);
	}

	async function runExport(exporter: () => Promise<void> | void) {
		setIsExporting(true);
		try {
			await exporter();
		} finally {
			setIsExporting(false);
		}
	}

	return (
		<div className={className}>
			<div className='mb-2.5 flex flex-wrap items-center justify-between gap-3'>
				<div className='flex flex-wrap items-center gap-2 text-xs'>
					{enableRowSelection && selectedCount > 0 && (
						<span className='text-ca-theme'>{selectedCount} ta qator tanlandi</span>
					)}
				</div>
				<div className='flex flex-wrap items-center gap-2 text-xs'>
					{enableExport && (
						<div className='flex gap-1'>
							<Button type='button' variant='white' size='sm' onClick={handleCopy}>
								<FaCopy className='mr-1.5' /> Nusxalash
							</Button>
							<Button type='button' variant='white' size='sm' onClick={handleExportCsv}>
								<FaFileCsv className='mr-1.5' /> CSV
							</Button>
							<Button type='button' variant='white' size='sm' onClick={handlePrint}>
								<FaPrint className='mr-1.5' /> Chop etish
							</Button>
						</div>
					)}
					{(enableExportPdf || enableExportExcel) && (
						<div className='flex gap-1'>
							{enableExportPdf && (
								<Button
									type='button'
									variant='warning'
									size='sm'
									disabled={isExporting}
									onClick={() => runExport(onExportPdf ?? handleExportPdf)}
								>
									<FaFilePdf className='mr-1.5' /> PDF yuklash
								</Button>
							)}
							{enableExportExcel && (
								<Button
									type='button'
									variant='info'
									size='sm'
									disabled={isExporting}
									onClick={() => runExport(onExportExcel ?? handleExportExcel)}
								>
									<FaFileExcel className='mr-1.5' /> Excel yuklash
								</Button>
							)}
						</div>
					)}
					<PanelHeaderAction>
						{enableColumnVisibility && (
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button type='button' variant='white' size='sm'>
										<FaColumns className='mr-1.5' /> Ustunlar
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent className='min-w-[180px] p-2'>
									{table
										.getAllLeafColumns()
										.filter((col) => col.getCanHide())
										.map((col) => (
											<Checkbox
												key={col.id}
												inline
												label={
													typeof col.columnDef.header === 'string' ? col.columnDef.header : col.id
												}
												checked={col.getIsVisible()}
												onCheckedChange={(v) => col.toggleVisibility(!!v)}
												className='px-2 py-1'
											/>
										))}
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</PanelHeaderAction>
					{enableGlobalFilter && (
						<>
							<label htmlFor='datatable-search'>Qidirish:</label>
							<Input
								id='datatable-search'
								type='search'
								value={globalFilter}
								onChange={(e) => {
									handleGlobalFilterChange(e.target.value);
									table.setPageIndex(0);
								}}
								placeholder={searchPlaceholder}
								className='h-[30px] w-auto'
							/>
						</>
					)}
				</div>
			</div>

			<div className='overflow-x-auto'>
				<Table
					className='min-w-[640px] rounded-[3px] border border-ca-border'
					style={enableColumnResizing ? { width: table.getTotalSize() } : undefined}
				>
					<TableHeader>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map((header) => {
									const align = header.column.columnDef.meta?.align ?? 'left';
									return (
										<TableHead
											key={header.id}
											className={cn(
												'relative',
												alignTextClass[align],
												enableBordered && 'border-x border-t border-ca-border',
											)}
											style={enableColumnResizing ? { width: header.getSize() } : undefined}
										>
											{header.isPlaceholder ? null : (
												<div
													className={cn(
														'flex items-center gap-1',
														alignJustifyClass[align],
														header.column.getCanSort() &&
															enableSorting &&
															'cursor-pointer select-none',
													)}
													onClick={header.column.getToggleSortingHandler()}
												>
													{flexRender(header.column.columnDef.header, header.getContext())}
													{enableSorting && header.column.getCanSort() && (
														<span className='text-[10px] text-ca-text'>
															{{
																asc: <FaSortUp />,
																desc: <FaSortDown />,
															}[header.column.getIsSorted() as string] ?? <FaSort />}
														</span>
													)}
												</div>
											)}
											{enableColumnResizing && header.column.getCanResize() && (
												<div
													onMouseDown={header.getResizeHandler()}
													onTouchStart={header.getResizeHandler()}
													className={cn(
														'absolute top-0 right-0 h-full w-1 cursor-col-resize touch-none select-none',
														header.column.getIsResizing()
															? 'bg-ca-theme'
															: 'hover:bg-ca-border',
													)}
												/>
											)}
										</TableHead>
									);
								})}
							</TableRow>
						))}
						{enableColumnFilters &&
							table.getHeaderGroups().map((headerGroup) => (
								<TableRow key={`${headerGroup.id}-filters`}>
									{headerGroup.headers.map((header) => (
										<TableHead
											key={`${header.id}-filter`}
											className={cn(
												'py-1.5',
												enableBordered && 'border-x border-b border-ca-border',
											)}
										>
											{header.column.getCanFilter() ? (
												header.column.columnDef.meta?.filterVariant === 'select' ? (
													<Combobox
														clearable
														value={(header.column.getFilterValue() as string) ?? ''}
														onChange={(value) => {
															header.column.setFilterValue(value || undefined);
															table.setPageIndex(0);
														}}
														options={header.column.columnDef.meta?.filterOptions}
														loadOptions={header.column.columnDef.meta?.filterLoadOptions}
														selectedLabel={header.column.columnDef.meta?.filterSelectedLabel?.(
															(header.column.getFilterValue() as string) ?? '',
														)}
														placeholder={
															header.column.columnDef.meta?.filterPlaceholder ??
															'Barchasi'
														}
														disabled={header.column.columnDef.meta?.filterDisabled}
														searchPlaceholder='Qidirish...'
														className='h-[26px] min-w-[130px] text-[11px]'
														contentClassName='w-[280px]! max-w-[90vw]'
														wrapOptions
													/>
												) : (
													<Input
														value={(header.column.getFilterValue() as string) ?? ''}
														onChange={(e) => {
															header.column.setFilterValue(e.target.value);
															table.setPageIndex(0);
														}}
														placeholder='Filtr...'
														className='h-[26px] text-[11px]'
													/>
												)
											) : null}
										</TableHead>
									))}
								</TableRow>
							))}
					</TableHeader>
					<TableBody>
						{isLoading ? (
							Array.from({ length: resolvedSkeletonRows }).map((_, rowIndex) => (
								<TableRow key={`skeleton-${rowIndex}`}>
									{columns.map((_col, colIndex) => (
										<TableCell key={colIndex}>
											<Skeleton className='h-4 w-full' />
										</TableCell>
									))}
								</TableRow>
							))
						) : bodyRows.length ? (
							bodyRows.map((row, index) => {
								const rowClassName = getRowClassName?.(row.original);
								return (
									<Fragment key={row.id}>
										<TableRow className='group'>
											{row.getVisibleCells().map((cell) => {
												const rowSpans = rowSpansByColumnId[cell.column.id];
												if (rowSpans && rowSpans[index] === 0) return null;
												return (
													<TableCell
														key={cell.id}
														rowSpan={rowSpans ? rowSpans[index] : undefined}
														className={cn(
															alignTextClass[cell.column.columnDef.meta?.align ?? 'left'],
															enableStriping && index % 2 === 0 && 'bg-ca-table-stripe',
															'group-hover:bg-ca-table-hover',
															enableBordered && 'border-x border-b border-ca-border',
															!cell.column.columnDef.meta?.excludeRowHighlight && rowClassName,
															row.getIsSelected() && 'bg-ca-selected-row!',
														)}
														style={
															enableColumnResizing
																? { width: cell.column.getSize() }
																: undefined
														}
													>
														<BodyCell cell={cell} />
													</TableCell>
												);
											})}
										</TableRow>
										{enableExpanding && row.getIsExpanded() && (
											<TableRow>
												<TableCell
													colSpan={row.getVisibleCells().length}
													className='bg-ca-silver-light'
												>
													{renderExpandedRow ? renderExpandedRow(row.original) : null}
												</TableCell>
											</TableRow>
										)}
									</Fragment>
								);
							})
						) : (
							<TableRow>
								<TableCell colSpan={columns.length} className='p-0'>
									<div className='flex h-40 flex-col items-center justify-center gap-2 text-ca-text'>
										{emptyIcon}
										<div className='text-xs'>{emptyMessage}</div>
									</div>
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>

			{enablePagination && (
				<div className='mt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs'>
					<div className='flex flex-wrap items-center gap-3'>
						<Select
									value={String(pageSize)}
									onValueChange={(value) => {
										table.setPagination({ pageIndex: 0, pageSize: Number(value) });
									}}
								>
									<SelectTrigger className='h-[26px] w-[60px]'>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{(pageSizeOptions.includes(pageSize)
										? pageSizeOptions
										: [...pageSizeOptions, pageSize].sort((x, y) => x - y)
									).map((size) => (
											<SelectItem key={size} value={String(size)}>
												{size}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
					<div>
						{totalCount} tadan {start} dan {end} gacha ko'rsatilmoqda
					</div>
					</div>
					<Pagination
						page={pageIndex + 1}
						totalPages={table.getPageCount()}
						onPageChange={(p) => table.setPageIndex(p - 1)}
					/>
				</div>
			)}
		</div>
	);
}

export function createSelectColumn<TData>(): ColumnDef<TData, unknown> {
	return {
		id: 'select',
		header: ({ table }) => (
			<Checkbox
				label=''
				checked={table.getIsAllPageRowsSelected()}
				onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
			/>
		),
		cell: ({ row }) => (
			<Checkbox label='' checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} />
		),
		enableSorting: false,
		enableHiding: false,
		enableColumnFilter: false,
		enableResizing: false,
		size: 36,
	};
}

export function createExpandColumn<TData>(): ColumnDef<TData, unknown> {
	return {
		id: 'expand',
		header: () => null,
		cell: ({ row }) => (
			<button
				type='button'
				onClick={row.getToggleExpandedHandler()}
				className='flex h-5 w-5 items-center justify-center text-ca-text hover:text-ca-heading'
				aria-label={row.getIsExpanded() ? "Qatorni yig'ish" : 'Qatorni yozish'}
			>
				{row.getIsExpanded() ? (
					<FaChevronDown className='text-[10px]' />
				) : (
					<FaChevronRight className='text-[10px]' />
				)}
			</button>
		),
		enableSorting: false,
		enableHiding: false,
		enableColumnFilter: false,
		enableResizing: false,
		size: 36,
	};
}
