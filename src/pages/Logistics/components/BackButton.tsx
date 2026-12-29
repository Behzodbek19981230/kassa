import type { ReactNode } from 'react';
import { Button } from '@/components/ui';
import { useGoBack } from '@/pages/Logistics/useGoBack';

export function BackButton({ fallback }: { fallback: string }) {
	const goBack = useGoBack(fallback);
	return (
		<Button type='button' variant='white' size='sm' className='shrink-0' onClick={goBack}>
			← Orqaga
		</Button>
	);
}

/** Title of an inner page: "← Orqaga" on its left. */
export function BackTitle({ fallback, children }: { fallback: string; children: ReactNode }) {
	return (
		<span className='flex flex-wrap items-center gap-2.5'>
			<BackButton fallback={fallback} />
			{children}
		</span>
	);
}
