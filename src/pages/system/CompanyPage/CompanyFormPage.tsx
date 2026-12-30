import { useState } from 'react';
import { FaArrowLeft, FaExclamationTriangle } from 'react-icons/fa';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, Panel, Skeleton } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import CompanyForm from '@/pages/system/CompanyPage/components/CompanyForm';
import { useCompanyQuery } from '@/services/company/company.queries';
import type { Company } from '@/services/company/company.types';

/** Loads the company, then shows its form. */
function EditCompany({ id, hideFlags, onClose }: { id: number; hideFlags: boolean; onClose: () => void }) {
	const { data, isFetching, isError, error } = useCompanyQuery(id);
	// The form reads its values once, so it waits for the fresh company instead of starting from a cached one,
	// and then keeps that company: a later refetch must not reset what the user has typed.
	const [item, setItem] = useState<Company>();
	if (!item && data && !isFetching && !isError) setItem(data);

	if (item) return <CompanyForm mode='edit' item={item} hideFlags={hideFlags} onClose={onClose} />;

	if (isError && !isFetching) {
		return (
			<div className='flex flex-col items-center gap-2 py-10 text-center text-ca-text'>
				<FaExclamationTriangle className='text-4xl text-ca-red' />
				<div>{getApiErrorMessage(error, 'Xatolik yuz berdi')}</div>
			</div>
		);
	}

	return (
		<div className='flex max-w-5xl flex-col gap-4'>
			<Skeleton className='h-14 w-14' />
			<Skeleton className='h-9 w-full' />
			<Skeleton className='h-9 w-full' />
			<Skeleton className='h-9 w-full' />
			<Skeleton className='h-52 w-full' />
		</div>
	);
}

interface CompanyFormPageProps {
	/** `about` edits the currently selected company and goes back to "Tashkilot ma'lumotlari". */
	mode: 'create' | 'edit' | 'about';
}

export default function CompanyFormPage({ mode }: CompanyFormPageProps) {
	const navigate = useNavigate();
	const { id } = useParams();
	const { companyId, canWrite } = useCurrentCompany();

	const backPath = mode === 'about' ? '/system/about' : '/system/companies';
	const editId = mode === 'about' ? companyId : Number(id);
	const goBack = () => navigate(backPath);

	// Same rule as the buttons that lead here: the companies list hides them without write access.
	if (mode !== 'about' && !canWrite) return <Navigate to={backPath} replace />;

	return (
		<Panel
			title={mode === 'create' ? "Tashkilot qo'shish" : 'Tashkilotni tahrirlash'}
			actions={
				<Button type='button' variant='warning' size='sm' onClick={goBack}>
					<FaArrowLeft className='mr-1.5' /> Orqaga qaytish
				</Button>
			}
		>
			{mode === 'create' ? (
				<CompanyForm mode='create' onClose={goBack} />
			) : editId ? (
				<EditCompany key={editId} id={editId} hideFlags={mode === 'about'} onClose={goBack} />
			) : (
				<div className='py-10 text-center text-ca-text'>Tashkilot topilmadi</div>
			)}
		</Panel>
	);
}
