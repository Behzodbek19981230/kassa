import type { ReactNode } from 'react';
import { FaArrowLeft } from 'react-icons/fa';
import { Button } from '@/components/ui';
import { useGoBack } from '@/pages/Logistics/useGoBack';

export function BackButton({ fallback }: { fallback: string }) {
	const goBack = useGoBack(fallback);
	return (
		<Button type='button' variant='white' size='sm' className='shrink-0' onClick={goBack}>
			<FaArrowLeft className='mr-1.5 shrink-0' /> Orqaga
		</Button>
	);
}

/** Title of an inner page: the "Orqaga" button on its left. */
export function BackTitle({ fallback, children }: { fallback: string; children: ReactNode }) {
	return (
		<span className='flex flex-wrap items-center gap-2.5'>
			<BackButton fallback={fallback} />
			{children}
		</span>
	);
}
