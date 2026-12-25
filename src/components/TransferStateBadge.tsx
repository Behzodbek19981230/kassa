import { Badge, type BadgeProps } from '@/components/ui/Badge';
import type { WarehouseTransferState } from '@/services/warehouse-transfer/warehouse-transfer.types';

const VARIANT: Record<WarehouseTransferState, BadgeProps['variant']> = {
	draft: 'default',
	new: 'primary',
	in_progress: 'warning',
	done: 'success',
};

interface TransferStateBadgeProps {
	transfer: { state?: WarehouseTransferState; state_display?: string };
}

/** "Yangi" / "Jarayonda" / "Bajarildi", as worked out and named by the backend. */
export default function TransferStateBadge({ transfer }: TransferStateBadgeProps) {
	if (!transfer.state) return null;
	return (
		<Badge variant={VARIANT[transfer.state]} className='whitespace-nowrap'>
			{transfer.state_display}
		</Badge>
	);
}
