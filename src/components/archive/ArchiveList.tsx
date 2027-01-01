import { useState } from 'react';
import { FaUndo } from 'react-icons/fa';
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, useNotification } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Pager } from '@/pages/Logistics/components/shared';
import { useArchivedListQuery, useRestoreMutation } from '@/services/archive/archive.queries';
import type { ArchiveFields, ArchiveResource } from '@/services/archive/archive.types';

export interface ArchiveColumn<T> {
	header: string;
	value: (row: T) => string | number;
}

interface ArchiveListProps<T> {
	resource: ArchiveResource;
	/** What identifies a row; the archive columns follow them. */
	columns: ArchiveColumn<T>[];
}

const HEAD = 'bg-ca-theme text-white';

/** The "Arxiv" tab of a page: the only action is restoring. */
export default function ArchiveList<T extends ArchiveFields & { id: number }>({ resource, columns }: ArchiveListProps<T>) {
	const { notify } = useNotification();
	const [page, setPage] = useState(1);
	const [limit, setLimit] = useState(25);
	const [search, setSearch] = useState('');
	const query = useArchivedListQuery<T>(resource, { page, limit, search: search || undefined });
	const restore = useRestoreMutation();
	const rows = query.data?.results ?? [];
	const colSpan = columns.length + 4;

	async function handleRestore(id: number) {
		try {
			const result = await restore.mutateAsync({ resource, id });
			notify({ title: result.message });
			// The last row of a page leaves it empty, and the backend refuses a page that no longer exists.
			if (rows.length === 1 && page > 1) setPage(page - 1);
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Tiklab bo'lmadi") });
		}
	}

	return (
		<>
			<div className='mb-3 max-w-xs'>
				<SearchInput
					label='Arxivdan qidirish'
					placeholder='Qidirish'
					value={search}
					onChange={(value) => {
						setSearch(value);
						setPage(1);
					}}
				/>
			</div>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							{columns.map((column) => (
								<TableHead key={column.header} className={HEAD}>
									{column.header}
								</TableHead>
							))}
							<TableHead className={HEAD}>Qachon</TableHead>
							<TableHead className={HEAD}>Kim</TableHead>
							<TableHead className={HEAD}>Nima bilan birga</TableHead>
							<TableHead className={`${HEAD} w-px`}>Amal</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{(query.isLoading || query.isError || rows.length === 0) && (
							<TableRow>
								<TableCell colSpan={colSpan} className={query.isError ? 'text-center text-ca-red' : 'text-center'}>
									{query.isLoading
										? 'Yuklanmoqda...'
										: query.isError
											? getApiErrorMessage(query.error, 'Xatolik yuz berdi')
											: "Arxiv bo'sh"}
								</TableCell>
							</TableRow>
						)}
						{rows.map((row) => {
							const by = row.archived_by_detail;
							return (
								<TableRow key={row.id}>
									{columns.map((column) => (
										<TableCell key={column.header}>{column.value(row)}</TableCell>
									))}
									<TableCell>{formatDateTime(row.archived_at)}</TableCell>
									<TableCell>
										{by ? [by.first_name, by.last_name].filter(Boolean).join(' ') || by.username : '—'}
									</TableCell>
									<TableCell>{row.archive_source ? `${row.archive_source} bilan birga` : '—'}</TableCell>
									<TableCell>
										<Button
											type='button'
											variant='success'
											size='sm'
											className='whitespace-nowrap'
											loading={restore.isPending && restore.variables?.id === row.id}
											disabled={restore.isPending}
											onClick={() => handleRestore(row.id)}
										>
											<FaUndo className='mr-1.5' /> Tiklash
										</Button>
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</div>
			<Pager
				meta={query.data?.pagination}
				page={page}
				limit={limit}
				onPage={setPage}
				onLimit={(value) => {
					setLimit(value);
					setPage(1);
				}}
			/>
		</>
	);
}
