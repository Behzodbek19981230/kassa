import { type ReactNode, useState } from 'react';
import { Button, Panel } from '@/components/ui';
import { usePermissions } from '@/lib/permissions';

/** "Ro'yxat" / "Arxiv" over a page; only Super Admin has the archive. */
export default function ArchiveSwitch({ children, archive }: { children: ReactNode; archive: ReactNode }) {
	const { isSuperAdmin } = usePermissions();
	const [isArchive, setIsArchive] = useState(false);
	if (!isSuperAdmin) return children;

	return (
		<>
			<div className='mb-3 flex gap-2 rounded-[3px] bg-ca-silver-light p-3 shadow-sm'>
				<Button type='button' className='flex-1' variant={isArchive ? 'white' : 'theme'} onClick={() => setIsArchive(false)}>
					Ro'yxat
				</Button>
				<Button type='button' className='flex-1' variant={isArchive ? 'theme' : 'white'} onClick={() => setIsArchive(true)}>
					Arxiv
				</Button>
			</div>
			{isArchive ? <Panel title='Arxiv'>{archive}</Panel> : children}
		</>
	);
}
