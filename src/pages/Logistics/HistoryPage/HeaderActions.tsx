import { FaPlus } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { Button, PanelHeaderAction } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';

interface HeaderActionsProps {
	kind: 'cargo' | 'trip';
	/** Filters of the tab, for the exported file. */
	filters: object;
}

const KINDS = {
	cargo: { file: 'logistika-yuklar', createPath: '/logistics/history/cargos/create', createLabel: 'Chet eldan yuk chiqarish' },
	trip: {
		file: 'logistika-reyslar',
		createPath: '/logistics/history/trips/create',
		createLabel: "O'zbekistonga yuk chiqarish",
	},
};

/** Buttons a tab puts in the panel's header. */
export default function HeaderActions({ kind, filters }: HeaderActionsProps) {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const { canManageLogistics } = usePermissions();
	const { file, createPath, createLabel } = KINDS[kind];

	return (
		<PanelHeaderAction>
			<div className='flex flex-wrap justify-end gap-2'>
				<ExportButtons path={kind} params={filters} name={file} />
				{canManageLogistics && canWrite && (
					<Button type='button' variant='success' size='sm' onClick={() => navigate(createPath)}>
						<FaPlus className='mr-1.5' /> {createLabel}
					</Button>
				)}
			</div>
		</PanelHeaderAction>
	);
}
