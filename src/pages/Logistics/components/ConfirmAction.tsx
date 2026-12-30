import { type ReactNode, useState } from 'react';
import { Button, useNotification } from '@/components/ui';
import type { ButtonProps } from '@/components/ui/Button';
import { ConfirmModal } from '@/pages/Logistics/components/shared';
import { useLogisticsActionMutation } from '@/services/logistics/logistics.queries';

interface ConfirmActionProps extends Pick<ButtonProps, 'variant' | 'size' | 'title' | 'aria-label' | 'className'> {
	/** Content of the button. */
	label: ReactNode;
	heading: string;
	/** What will happen. */
	children: ReactNode;
	confirmLabel: string;
	run: () => Promise<unknown>;
	successTitle: string;
	onDone?: () => void;
}

/** A button that asks first; the dialog stays open with the backend's message when it refuses. */
export default function ConfirmAction({
	label,
	heading,
	children,
	confirmLabel,
	run,
	successTitle,
	onDone,
	...button
}: ConfirmActionProps) {
	const { notify } = useNotification();
	const mutation = useLogisticsActionMutation();
	const [isOpen, setIsOpen] = useState(false);

	async function handleConfirm() {
		try {
			await mutation.mutateAsync(run);
		} catch {
			return; // shown by the dialog
		}
		setIsOpen(false);
		notify({ title: successTitle });
		onDone?.();
	}

	return (
		<>
			<Button
				type='button'
				{...button}
				onClick={() => {
					mutation.reset();
					setIsOpen(true);
				}}
			>
				{label}
			</Button>
			{isOpen && (
				<ConfirmModal
					title={heading}
					confirmLabel={confirmLabel}
					loading={mutation.isPending}
					error={mutation.error}
					onClose={() => setIsOpen(false)}
					onConfirm={handleConfirm}
				>
					{children}
				</ConfirmModal>
			)}
		</>
	);
}
