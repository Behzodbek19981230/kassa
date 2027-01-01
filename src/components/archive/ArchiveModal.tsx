import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import ArchiveBlockers from '@/components/archive/ArchiveBlockers';
import { getApiErrorMessage } from '@/lib/errors';
import { invalidateArchivable, useArchiveMutation, useArchivePreviewQuery } from '@/services/archive/archive.queries';
import { archiveErrorBody } from '@/services/archive/archive.service';
import type { ArchivePreview, ArchiveResource } from '@/services/archive/archive.types';

interface ArchiveModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	resource: ArchiveResource;
	id: number;
	name: string;
}

/** Shows what will be archived (or why it can't be) before doing it. */
export default function ArchiveModal({ open, setOpen, resource, id, name }: ArchiveModalProps) {
	const { notify } = useNotification();
	const queryClient = useQueryClient();
	const preview = useArchivePreviewQuery(resource, id);
	const mutation = useArchiveMutation(resource);
	/** Stock or a cart appeared between the preview and the confirmation. */
	const [blocked, setBlocked] = useState<ArchivePreview | null>(null);

	const info = blocked ?? preview.data;
	const canArchive = Boolean(info?.can_archive) && !preview.isError;

	function close() {
		// A refusal such as "already archived" leaves the list stale; reloading it earlier would close this dialog.
		if (preview.isError) invalidateArchivable(queryClient);
		setOpen(false);
	}

	async function handleArchive() {
		try {
			const result = await mutation.mutateAsync(id);
			notify({ title: result.message });
			setOpen(false);
		} catch (err) {
			const body = archiveErrorBody<ArchivePreview>(err);
			if (body?.code === 'archive_blocked') {
				setBlocked({ can_archive: false, message: body.message ?? '', blockers: body.blockers ?? [] });
				return;
			}
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, 'Arxivlashda xatolik yuz berdi') });
			invalidateArchivable(queryClient);
			setOpen(false);
		}
	}

	return (
		<Modal open={open} onOpenChange={(next) => !next && close()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Arxivlash: {name}</ModalTitle>
				</ModalHeader>
				<ModalBody>
					{preview.isLoading && <p>Tekshirilmoqda...</p>}
					{preview.isError && (
						<p className='text-ca-red'>{getApiErrorMessage(preview.error, 'Xatolik yuz berdi')}</p>
					)}
					{info && (
						<p className={info.can_archive ? undefined : 'font-semibold text-ca-red'}>{info.message}</p>
					)}
					{info && !info.can_archive && <ArchiveBlockers blockers={info.blockers} />}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={close}>
						{canArchive ? 'Bekor qilish' : 'Yopish'}
					</Button>
					{canArchive && (
						<Button type='button' variant='danger' onClick={handleArchive} loading={mutation.isPending}>
							Ha, arxivlash
						</Button>
					)}
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
