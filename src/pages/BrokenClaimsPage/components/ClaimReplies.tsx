import { FaPaperPlane, FaTrash } from 'react-icons/fa';
import { Button, useNotification } from '@/components/ui';
import { formatDateTime } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import ClaimThumb from '@/pages/BrokenClaimsPage/components/ClaimThumb';
import { REPLY_STATE_CLASS } from '@/pages/BrokenClaimsPage/labels';
import { useBrokenClaimActionMutation } from '@/services/broken-claim/broken-claim.queries';
import type { BrokenClaimImage, BrokenClaimReply } from '@/services/broken-claim/broken-claim.types';

interface ClaimRepliesProps {
	replies: BrokenClaimReply[];
	canWrite: boolean;
	onOpenImage: (images: BrokenClaimImage[], image: BrokenClaimImage) => void;
}

/** Messages sent to the client's bot chat, newest first, with resend and delete. */
export default function ClaimReplies({ replies, canWrite, onOpenImage }: ClaimRepliesProps) {
	const { notify } = useNotification();
	const mutation = useBrokenClaimActionMutation();

	async function handleAction(action: 'send' | 'delete', reply: BrokenClaimReply) {
		try {
			await mutation.mutateAsync({ action, replyId: reply.id });
			notify({ title: action === 'send' ? 'Qayta yuborilmoqda' : "Mijoz chatidan o'chirilmoqda" });
		} catch (err) {
			notify({
				title: 'Xatolik',
				text: getApiErrorMessage(err, action === 'send' ? "Yuborib bo'lmadi" : "O'chirib bo'lmadi"),
			});
		}
	}

	return (
		<section>
			<h4 className='mb-2 text-sm font-semibold'>Botga yuborilgan javoblar</h4>
			{replies.length === 0 && <p>Hali javob berilmagan.</p>}
			{replies.map((reply) => (
				<div key={reply.id} className='mb-2 flex items-start gap-3 rounded-[3px] border border-ca-border bg-ca-silver px-3.5 py-3'>
					<div className='min-w-0 flex-1'>
						<span className='font-semibold text-ca-heading'>{reply.kind_display}</span>{' '}
						{formatDateTime(reply.sent_at ?? reply.created_time)}, {reply.created_by_name}
						<p className={cn('my-1 text-sm wrap-anywhere whitespace-pre-line', reply.state !== 'deleted' && 'text-ca-heading')}>
							{reply.text}
						</p>
						{reply.images.length > 0 && (
							<div className='mb-2 flex flex-wrap gap-1.5'>
								{reply.images.map((image) => (
									<button
										key={image.id}
										type='button'
										aria-label="Rasmni ko'rish"
										disabled={!image.image}
										onClick={() => onOpenImage(reply.images, image)}
									>
										<ClaimThumb image={image} className='h-14 w-14' />
									</button>
								))}
							</div>
						)}
						<span className={cn('font-semibold', REPLY_STATE_CLASS[reply.state])}>{reply.state_display}</span>
						{reply.note && ` ${reply.note}`}
						{reply.state === 'sent' && !reply.can_delete && (
							<div>48 soatdan oshgan, Telegram o'chirtirmaydi</div>
						)}
					</div>
					{canWrite && (
						<div className='flex gap-1.5'>
							<Button
								type='button'
								variant='success'
								size='icon'
								title='Qayta yuborish'
								aria-label='Qayta yuborish'
								disabled={!reply.can_send || mutation.isPending}
								onClick={() => handleAction('send', reply)}
							>
								<FaPaperPlane />
							</Button>
							<Button
								type='button'
								variant='danger'
								size='icon'
								title="Botdan o'chirish"
								aria-label="Botdan o'chirish"
								disabled={!reply.can_delete || mutation.isPending}
								onClick={() => handleAction('delete', reply)}
							>
								<FaTrash />
							</Button>
						</div>
					)}
				</div>
			))}
		</section>
	);
}
