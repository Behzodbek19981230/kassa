import { isAxiosError } from 'axios';
import { useState, type ReactNode } from 'react';
import { FaArrowLeft, FaEdit, FaExclamationTriangle, FaFilePdf } from 'react-icons/fa';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Panel, Skeleton, useNotification } from '@/components/ui';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { useCurrentCompany } from '@/lib/company';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { formatUzPhone } from '@/lib/phone';
import UserDocumentsPanel from '@/pages/system/UserDetailPage/components/UserDocumentsPanel';
import { downloadErrorMessage } from '@/pages/system/UserDetailPage/files';
import UserFormModal from '@/pages/system/UserPage/components/UserFormModal';
import { getUserTab } from '@/pages/system/UserPage/userTabs';
import { useDistrictQuery } from '@/services/district/district.queries';
import { useRegionQuery } from '@/services/region/region.queries';
import { useUserQuery } from '@/services/user/user.queries';
import { userService } from '@/services/user/user.service';
import { USER_TYPE_LABELS, userFullNameWithPatronymic, type User } from '@/services/user/user.types';

const GENDER_LABELS: Record<string, string> = { male: 'Erkak', female: 'Ayol' };

/** "Toshkent shahri, Chilonzor tumani": the user carries only ids. */
function UserArea({ user }: { user: User }) {
	const districtQuery = useDistrictQuery(user.district ?? undefined);
	const regionId = user.district == null ? user.region : districtQuery.data && !districtQuery.data.region_detail ? user.region : null;
	const regionQuery = useRegionQuery(regionId ?? undefined);

	if (districtQuery.isLoading || regionQuery.isLoading) return <Skeleton className='h-4 w-40' />;
	const region = districtQuery.data?.region_detail?.name ?? regionQuery.data?.name;
	return <>{[region, districtQuery.data?.name].filter(Boolean).join(', ') || '—'}</>;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className='grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-ca-border py-2 last:border-b-0 sm:grid-cols-[160px_minmax(0,1fr)]'>
			<dt>{label}</dt>
			<dd className='m-0 font-medium break-words text-ca-heading'>{children || '—'}</dd>
		</div>
	);
}

function UserInfo({ user, showPassport }: { user: User; showPassport: boolean }) {
	const name = userFullNameWithPatronymic(user) || user.username;
	const initials = `${user.last_name?.[0] ?? ''}${user.first_name?.[0] ?? ''}`.toUpperCase();
	// An account-only employee has the same text in both, so it is shown once.
	const typeName = user.type_name ?? (user.type == null ? undefined : USER_TYPE_LABELS[user.type]);

	return (
		<div className='flex flex-col gap-5 sm:flex-row'>
			<div className='flex aspect-[3/4] w-36 shrink-0 items-center justify-center self-center overflow-hidden rounded-[3px] border border-ca-border bg-ca-silver sm:self-start'>
				{user.avatar ? (
					<img src={user.avatar} alt={name} className='h-full w-full object-cover' />
				) : (
					<span className='text-4xl font-semibold text-ca-text'>{initials || '—'}</span>
				)}
			</div>
			<div className='min-w-0 flex-1'>
				<div className='flex flex-wrap items-center gap-3'>
					<h1 className='text-xl font-semibold break-words'>{name}</h1>
					<Badge variant={user.is_active ? 'success' : 'default'}>{user.is_active ? 'Faol' : 'Arxivda'}</Badge>
				</div>
				<p className='mt-1 mb-3 text-sm'>{[...new Set([typeName, user.roles?.name])].filter(Boolean).join(' · ') || '—'}</p>
				<dl className='m-0 max-w-3xl text-sm'>
					<InfoRow label='Telefon'>{user.phone_number && formatUzPhone(user.phone_number)}</InfoRow>
					<InfoRow label="Tug'ilgan sanasi">{formatDate(user.date_of_birthday)}</InfoRow>
					<InfoRow label='Jinsi'>{user.gender && GENDER_LABELS[user.gender]}</InfoRow>
					{showPassport && (
						<InfoRow label='Pasport'>{[user.passport_seria, user.passport_number].filter(Boolean).join(' ')}</InfoRow>
					)}
					<InfoRow label='Hudud'>
						<UserArea user={user} />
					</InfoRow>
					<InfoRow label='Manzil'>{user.address}</InfoRow>
					<InfoRow label='Kompaniya'>{user.trade_company_detail?.name}</InfoRow>
				</dl>
			</div>
		</div>
	);
}

/** One employee, read-only: their information on top, their documents below. */
export default function UserDetailPage() {
	const { id } = useParams();
	const userId = Number(id);
	const validId = Number.isInteger(userId) && userId > 0;
	const navigate = useNavigate();
	const location = useLocation();
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canManageEmployee, canViewUsersPage, homePath } = usePermissions();
	const [editing, setEditing] = useState(false);
	const [exporting, setExporting] = useState(false);

	const { data: user, isLoading, isFetching, error, refetch } = useUserQuery(validId ? userId : undefined);
	const notFound = !validId || (isAxiosError(error) && error.response?.status === 404);

	// Whether the documents may be asked for depends on the employee's role. The users list passes it along, so both
	// requests start together; on a direct link Super Admin doesn't need it, and the others wait for the user.
	const listedRoleKey = (location.state as { userRoleKey?: string | null } | null)?.userRoleKey;
	const canManage = canManageEmployee(user ?? { role_key: listedRoleKey });
	const isArchived = user?.is_active === false;

	const backToList = () => {
		// Going back keeps the list's tab; a directly opened link has no history.
		if (location.key !== 'default') navigate(-1);
		else if (!canViewUsersPage) navigate(homePath);
		else navigate(user ? `/system/users?tab=${getUserTab(user)}` : '/system/users');
	};

	async function handleExportPdf() {
		const tab = openPendingTab();
		setExporting(true);
		try {
			loadBlobIntoTab(await userService.exportPdf(userId), tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await downloadErrorMessage(err) });
		} finally {
			setExporting(false);
		}
	}

	const backButton = (
		<Button type='button' variant='white' size='sm' onClick={backToList}>
			<FaArrowLeft className='mr-1.5' /> Hodimlar
		</Button>
	);

	if (notFound || (error && !user)) {
		return (
			<div className='flex flex-col items-center gap-3 rounded-[3px] bg-ca-silver-light p-8 text-center'>
				<div className='flex items-center gap-2 text-ca-red'>
					<FaExclamationTriangle />
					{notFound ? "Hodim topilmadi yoki ruxsat yo'q" : getApiErrorMessage(error, "Ma'lumotlarni yuklab bo'lmadi")}
				</div>
				<div className='flex gap-2'>
					{backButton}
					{!notFound && (
						<Button type='button' variant='theme' size='sm' loading={isFetching} onClick={() => refetch()}>
							Qayta urinish
						</Button>
					)}
				</div>
			</div>
		);
	}

	return (
		<>
			<div className='mb-4 flex flex-wrap items-center gap-2'>
				{backButton}
				{user && canManage && (
					<div className='ml-auto flex flex-wrap gap-2'>
						<Button type='button' variant='danger' size='sm' loading={exporting} onClick={handleExportPdf}>
							<FaFilePdf className='mr-1.5' /> PDF yuklash
						</Button>
						{!isArchived && (
							<Button type='button' variant='warning' size='sm' onClick={() => setEditing(true)}>
								<FaEdit className='mr-1.5' /> Tahrirlash
							</Button>
						)}
					</div>
				)}
			</div>

			<Panel title="Hodim ma'lumotlari">
				{isLoading || !user ? (
					<div className='flex flex-col gap-5 sm:flex-row' aria-label="Hodim ma'lumotlari yuklanmoqda">
						<Skeleton className='aspect-[3/4] w-36 shrink-0 self-center sm:self-start' />
						<div className='flex-1 space-y-3'>
							<Skeleton className='h-7 w-64 max-w-full' />
							{Array.from({ length: 6 }, (_, i) => (
								<Skeleton key={i} className='h-5 max-w-xl' />
							))}
						</div>
					</div>
				) : (
					<UserInfo user={user} showPassport={canManage} />
				)}
			</Panel>

			{canManage && (
				// Keyed: another employee's page starts from its own first page of documents.
				<UserDocumentsPanel
					key={userId}
					userId={userId}
					canAdd={canWrite && user?.is_active === true}
					canDelete={canWrite}
				/>
			)}

			{editing && user && <UserFormModal open setOpen={setEditing} mode='edit' item={user} />}
		</>
	);
}
