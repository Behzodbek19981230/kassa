import { FaUndo } from 'react-icons/fa';
import { Button, useNotification } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { useRestoreMutation } from '@/services/archive/archive.queries';
import { archiveErrorBody } from '@/services/archive/archive.service';
import { ARCHIVE_KINDS, type ArchivedRef } from '@/services/archive/archive.types';

interface RestoreFromArchiveProps {
	/** What saving the form failed with; nothing is shown unless the same record is in the archive. */
	error: unknown;
	onRestored: (record: ArchivedRef) => void;
}

export default function RestoreFromArchive({ error, onRestored }: RestoreFromArchiveProps) {
	const { notify } = useNotification();
	const { isSuperAdmin } = usePermissions();
	const restore = useRestoreMutation();
	const body = archiveErrorBody<{ archived: ArchivedRef }>(error);
	const record = body?.code === 'exists_in_archive' ? body.archived : undefined;
	const resource = record && ARCHIVE_KINDS[record.kind];
	if (!isSuperAdmin || !record || !resource) return null;

	async function handleRestore() {
		if (!record || !resource) return;
		try {
			const result = await restore.mutateAsync({ resource, id: record.id });
			notify({ title: result.message });
			onRestored(record);
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Tiklab bo'lmadi") });
		}
	}

	return (
		<Button type='button' variant='success' size='sm' className='mb-3' loading={restore.isPending} onClick={handleRestore}>
			<FaUndo className='mr-1.5' /> Arxivdan tiklash: {record.name}
		</Button>
	);
}
