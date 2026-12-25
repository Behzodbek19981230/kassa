import { useState } from 'react';
import { FaArrowLeft, FaExclamationTriangle } from 'react-icons/fa';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge, Button } from '@/components/ui';
import ImageViewer from '@/components/ImageViewer';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import ClaimConfirmModal from '@/pages/BrokenClaimsPage/components/ClaimConfirmModal';
import ClaimReplies from '@/pages/BrokenClaimsPage/components/ClaimReplies';
import ClaimReplyForm from '@/pages/BrokenClaimsPage/components/ClaimReplyForm';
import ClaimSteps from '@/pages/BrokenClaimsPage/components/ClaimSteps';
import ClaimThumb from '@/pages/BrokenClaimsPage/components/ClaimThumb';
import { formatClientPhone, STATUS_VARIANT } from '@/pages/BrokenClaimsPage/labels';
import { useBrokenClaimQuery } from '@/services/broken-claim/broken-claim.queries';
import type { BrokenClaimImage, BrokenClaimReplyAction } from '@/services/broken-claim/broken-claim.types';

/** One claim about broken goods: its pictures, progress, and the answers sent to the client. */
export default function BrokenClaimDetailPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const location = useLocation();
	const { canWrite } = useCurrentCompany();
	const [searchParams, setSearchParams] = useSearchParams();
	const { data: claim, isLoading, error } = useBrokenClaimQuery(Number(id) || undefined);
	const [imageIndex, setImageIndex] = useState(0);
	const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
	const [confirmAction, setConfirmAction] = useState<'taken' | 'reopen' | null>(null);

	const backToList = () => {
		const listSearch = (location.state as { listSearch?: string } | null)?.listSearch;
		navigate(`/customer-order-history${listSearch ?? '?tab=broken-claims'}`);
	};
	/** The open form is in the url: the list's buttons open the page right on it. */
	const setAction = (action: BrokenClaimReplyAction | null) =>
		setSearchParams(action ? { action } : {}, { replace: true, state: location.state });

	function openImage(images: BrokenClaimImage[], image: BrokenClaimImage) {
		const withFile = images.filter((other) => other.image);
		setViewer({ images: withFile.map((other) => other.image!), index: withFile.indexOf(image) });
	}

	if (isLoading) return <div className='p-5 text-center text-ca-text'>Yuklanmoqda...</div>;
	if (!claim) {
		return (
			<div className='flex flex-col items-center gap-3 p-5'>
				<div className='flex items-center gap-2 text-ca-red'>
					<FaExclamationTriangle /> {getApiErrorMessage(error, 'Ariza topilmadi')}
				</div>
				<Button type='button' variant='white' size='sm' onClick={backToList}>
					<FaArrowLeft className='mr-1.5' /> Ro'yxat
				</Button>
			</div>
		);
	}

	const allowed: Record<BrokenClaimReplyAction, boolean> = {
		accept: canWrite && claim.can_accept,
		reject: canWrite && claim.can_reject,
		ready: canWrite && claim.can_ready,
	};
	const action = (['accept', 'reject', 'ready'] as const).find((a) => a === searchParams.get('action') && allowed[a]);
	const shownImage = claim.images[imageIndex] ?? claim.images[0];

	return (
		<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5'>
			<div className='flex flex-wrap items-center gap-3'>
				<Button type='button' variant='white' size='sm' onClick={backToList}>
					<FaArrowLeft className='mr-1.5' /> Ro'yxat
				</Button>
				<h1 className='text-xl font-semibold'>Ariza #{claim.number}</h1>
				<Badge variant={STATUS_VARIANT[claim.status]}>{claim.status_display}</Badge>
				{!action && (
					<div className='ml-auto flex flex-wrap gap-2'>
						{canWrite && claim.can_reopen && (
							<Button type='button' variant='white' size='sm' onClick={() => setConfirmAction('reopen')}>
								"Yangi"ga qaytarish
							</Button>
						)}
						{allowed.reject && (
							<Button type='button' variant='danger' size='sm' onClick={() => setAction('reject')}>
								Otkaz qilish
							</Button>
						)}
						{allowed.accept && (
							<Button type='button' variant='success' size='sm' onClick={() => setAction('accept')}>
								Qabul qilish
							</Button>
						)}
						{allowed.ready && (
							<Button type='button' variant='success' size='sm' onClick={() => setAction('ready')}>
								Tayyor bo'ldi
							</Button>
						)}
						{canWrite && claim.can_take && (
							<Button type='button' variant='theme' size='sm' onClick={() => setConfirmAction('taken')}>
								Mijoz olib ketdi
							</Button>
						)}
					</div>
				)}
			</div>

			<ClaimSteps status={claim.status} history={claim.history} />

			<div className='grid gap-7 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]'>
				<div>
					{shownImage && (
						<button
							type='button'
							aria-label='Rasmni kattalashtirish'
							disabled={!shownImage.image}
							className='block w-full overflow-hidden rounded-[3px] bg-ca-muted'
							onClick={() => openImage(claim.images, shownImage)}
						>
							{shownImage.image ? (
								<img src={shownImage.image} alt='' className='h-[280px] w-full object-contain sm:h-[420px]' />
							) : (
								<ClaimThumb image={shownImage} className='h-[280px] w-full text-3xl sm:h-[420px]' />
							)}
						</button>
					)}
					{claim.images.length > 1 && (
						<div className='mt-2 flex flex-wrap gap-1.5'>
							{claim.images.map((image, index) => (
								<button
									key={image.id}
									type='button'
									aria-label={`${index + 1}-rasm`}
									aria-pressed={image === shownImage}
									className={cn(
										'rounded-[5px] border-2',
										image === shownImage ? 'border-ca-theme' : 'border-transparent',
									)}
									onClick={() => setImageIndex(index)}
								>
									<ClaimThumb image={image} className='h-16 w-16' />
								</button>
							))}
						</div>
					)}
				</div>

				<div className='min-w-0'>
					<dl className='mb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm'>
						<dt>Mijoz</dt>
						<dd className='font-semibold text-ca-heading'>{claim.client_name}</dd>
						<dt>Telefon</dt>
						<dd className='font-semibold text-ca-heading'>{formatClientPhone(claim.client_phone)}</dd>
					</dl>
					<div>Ariza matni</div>
					<p className='mt-1 mb-4 max-w-[70ch] text-sm wrap-anywhere whitespace-pre-line text-ca-heading'>{claim.text}</p>

					{action && <ClaimReplyForm key={action} claim={claim} action={action} onClose={() => setAction(null)} />}
					{(!action || claim.replies.length > 0) && (
						<ClaimReplies replies={claim.replies} canWrite={canWrite} onOpenImage={openImage} />
					)}
				</div>
			</div>

			{viewer && (
				<ImageViewer
					images={viewer.images}
					index={viewer.index}
					onIndexChange={(index) => setViewer({ ...viewer, index })}
					onClose={() => setViewer(null)}
				/>
			)}
			{confirmAction && (
				<ClaimConfirmModal action={confirmAction} claim={claim} onClose={() => setConfirmAction(null)} />
			)}
		</div>
	);
}
