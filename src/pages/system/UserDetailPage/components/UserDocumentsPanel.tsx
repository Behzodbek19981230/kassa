import { useState } from 'react';
import { FaDownload, FaExclamationTriangle, FaEye, FaPlus, FaTrash } from 'react-icons/fa';
import { Button, Pagination, Panel, Skeleton, useNotification } from '@/components/ui';
import { downloadBlob } from '@/lib/blob';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import AddDocumentModal from '@/pages/system/UserDetailPage/components/AddDocumentModal';
import DeleteDocumentModal from '@/pages/system/UserDetailPage/components/DeleteDocumentModal';
import DocumentPreviewModal, { type DocumentPreview } from '@/pages/system/UserDetailPage/components/DocumentPreviewModal';
import { downloadErrorMessage, fileExtension, previewType } from '@/pages/system/UserDetailPage/files';
import { useUserDocumentListQuery } from '@/services/user-document/user-document.queries';
import { userDocumentService } from '@/services/user-document/user-document.service';
import type { UserDocument } from '@/services/user-document/user-document.types';

const PAGE_SIZE = 20;

interface UserDocumentsPanelProps {
	userId: number;
	canAdd: boolean;
	canDelete: boolean;
}

/** An employee's documents. A file is fetched only when its button is pressed. */
export default function UserDocumentsPanel({ userId, canAdd, canDelete }: UserDocumentsPanelProps) {
	const { notify } = useNotification();
	const [page, setPage] = useState(1);
	const [adding, setAdding] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<UserDocument | null>(null);
	const [preview, setPreview] = useState<DocumentPreview | null>(null);
	/** The one button whose file is on its way, e.g. "view-12". */
	const [busy, setBusy] = useState<string | null>(null);

	const { data, isPending, isError, isFetching, error, refetch } = useUserDocumentListQuery({
		user: userId,
		page,
		limit: PAGE_SIZE,
		ordering: '-created_time',
	});
	const documents = data?.results ?? [];
	const total = data?.pagination.total;
	const lastPage = data?.pagination.lastPage ?? 1;

	async function openFile(doc: UserDocument, action: 'view' | 'download') {
		if (busy) return;
		setBusy(`${action}-${doc.id}`);
		try {
			const blob = await userDocumentService.download(doc.id);
			if (action === 'download') {
				downloadBlob(blob, doc.file_name);
			} else {
				// Typed here: the server may answer with a generic type, which an iframe would download instead of showing.
				const type = previewType(doc.file_name) ?? undefined;
				setPreview({ name: doc.name, fileName: doc.file_name, blob: new Blob([blob], { type }) });
			}
		} catch (err) {
			notify({ title: 'Xatolik', text: await downloadErrorMessage(err) });
		} finally {
			setBusy(null);
		}
	}

	const addButton = (
		<Button type='button' variant='info' size='sm' onClick={() => setAdding(true)}>
			<FaPlus className='mr-1.5' /> Hujjat qo'shish
		</Button>
	);

	return (
		<>
			<Panel title={total === undefined ? 'Hujjatlar' : `Hujjatlar (${total})`} actions={canAdd && addButton}>
				{isPending ? (
					<div className='space-y-2' aria-label='Hujjatlar yuklanmoqda'>
						<Skeleton className='h-12' />
						<Skeleton className='h-12' />
					</div>
				) : isError ? (
					<div className='flex flex-col items-center gap-3 py-6 text-center'>
						<div className='flex items-center gap-2 text-ca-red'>
							<FaExclamationTriangle /> {getApiErrorMessage(error, "Hujjatlarni yuklab bo'lmadi")}
						</div>
						<Button type='button' variant='white' size='sm' loading={isFetching} onClick={() => refetch()}>
							Qayta urinish
						</Button>
					</div>
				) : documents.length === 0 ? (
					<div className='flex flex-col items-center gap-3 py-6 text-center'>
						<p>Hujjatlar hali qo'shilmagan</p>
						{canAdd && addButton}
					</div>
				) : (
					<ul className='m-0 list-none space-y-2 p-0'>
						{documents.map((doc) => {
							const author = [doc.created_by_detail?.first_name, doc.created_by_detail?.last_name].filter(Boolean).join(' ');
							return (
								<li
									key={doc.id}
									className='flex flex-col gap-3 rounded-[3px] border border-ca-border p-3 md:flex-row md:items-center'
								>
									<div className='flex min-w-0 flex-1 items-center gap-3'>
										<span className='flex h-9 w-12 shrink-0 items-center justify-center rounded-[3px] bg-ca-theme/15 text-[11px] font-bold text-ca-theme uppercase'>
											{fileExtension(doc.file_name) || '—'}
										</span>
										<span className='min-w-0 text-sm font-medium break-words text-ca-heading'>{doc.name}</span>
									</div>
									<div className='flex gap-4 md:contents'>
										<span className='md:w-20'>{formatDate(doc.created_time, '—')}</span>
										<span className='min-w-0 truncate md:w-40'>{author || doc.created_by_detail?.username || '—'}</span>
									</div>
									<div className='flex flex-wrap gap-2 md:w-[290px] md:justify-end'>
										{previewType(doc.file_name) && (
											<Button
												type='button'
												variant='white'
												size='sm'
												loading={busy === `view-${doc.id}`}
												onClick={() => openFile(doc, 'view')}
											>
												<FaEye className='mr-1.5' /> Ko'rish
											</Button>
										)}
										<Button
											type='button'
											variant='white'
											size='sm'
											loading={busy === `download-${doc.id}`}
											onClick={() => openFile(doc, 'download')}
										>
											<FaDownload className='mr-1.5' /> Yuklash
										</Button>
										{canDelete && (
											<Button type='button' variant='danger' size='sm' onClick={() => setDeleteTarget(doc)}>
												<FaTrash className='mr-1.5' /> O'chirish
											</Button>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				)}
				{lastPage > 1 && <Pagination page={page} totalPages={lastPage} onPageChange={setPage} className='mt-4 justify-end' />}
			</Panel>

			{/* A new document is listed first, so the first page shows it. */}
			{adding && <AddDocumentModal open setOpen={setAdding} userId={userId} onAdded={() => setPage(1)} />}
			{deleteTarget && (
				<DeleteDocumentModal
					item={deleteTarget}
					onClose={() => setDeleteTarget(null)}
					onDeleted={() => {
						// The last document of the last page: that page no longer exists.
						if (documents.length === 1 && page > 1) setPage(page - 1);
					}}
				/>
			)}
			{preview && <DocumentPreviewModal preview={preview} onClose={() => setPreview(null)} />}
		</>
	);
}
