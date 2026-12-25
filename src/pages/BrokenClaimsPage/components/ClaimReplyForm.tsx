import { isAxiosError } from 'axios';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { FaPlus, FaTimes } from 'react-icons/fa';
import { Button, Textarea, useNotification } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { useBrokenClaimActionMutation } from '@/services/broken-claim/broken-claim.queries';
import type { BrokenClaimDetail, BrokenClaimReplyAction } from '@/services/broken-claim/broken-claim.types';

const MAX_TEXT = 900;
const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const REJECT_REASONS = [
	"Rasmda singan joyi ko'rinmayapti, aniqroq rasm bilan qayta yuboring.",
	'Singan tovar haqida olgan kuni xabar berish kerak.',
	'Tovar foydalanish vaqtida singan.',
];

const FORMS = {
	accept: { title: 'Qabul qilish', submit: 'Qabul qilish va yuborish', variant: 'success', withImages: false },
	reject: { title: 'Otkaz qilish', submit: 'Otkaz qilish va yuborish', variant: 'danger', withImages: true },
	ready: { title: "Tayyor bo'ldi", submit: 'Tayyor, xabar yuborish', variant: 'success', withImages: true },
} as const;

interface ClaimReplyFormProps {
	claim: BrokenClaimDetail;
	action: BrokenClaimReplyAction;
	onClose: () => void;
}

/** Accepts, rejects or finishes a claim with a message to the client. */
export default function ClaimReplyForm({ claim, action, onClose }: ClaimReplyFormProps) {
	const { notify } = useNotification();
	const mutation = useBrokenClaimActionMutation();
	const form = FORMS[action];
	const [text, setText] = useState(
		(action === 'accept' ? claim.default_texts.accepted : action === 'ready' ? claim.default_texts.ready : '') ?? '',
	);
	const [images, setImages] = useState<{ file: File; url: string }[]>([]);
	const [error, setError] = useState('');
	const textRef = useRef<HTMLTextAreaElement>(null);

	// Preview urls hold the files in memory until released.
	const urlsRef = useRef<string[]>([]);
	useEffect(() => {
		const urls = urlsRef.current;
		textRef.current?.focus();
		return () => urls.forEach((url) => URL.revokeObjectURL(url));
	}, []);

	function handleFiles(event: ChangeEvent<HTMLInputElement>) {
		const files = Array.from(event.target.files ?? []);
		// Lets the same file be picked again after it was removed.
		event.target.value = '';
		const valid = files.filter((file) => IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_BYTES);
		const added = valid.slice(0, MAX_IMAGES - images.length);
		setError(
			valid.length < files.length
				? "Faqat JPG, PNG yoki WEBP, har biri 10 MB gacha bo'lgan rasm qo'shiladi"
				: added.length < valid.length
					? `Ko'pi bilan ${MAX_IMAGES} ta rasm qo'shiladi`
					: '',
		);
		const withUrls = added.map((file) => ({ file, url: URL.createObjectURL(file) }));
		urlsRef.current.push(...withUrls.map((image) => image.url));
		setImages((prev) => [...prev, ...withUrls]);
	}

	async function handleSubmit(event: FormEvent) {
		event.preventDefault();
		setError('');
		try {
			const saved = await mutation.mutateAsync({
				action,
				id: claim.id,
				text: text.trim(),
				images: images.map((image) => image.file),
			});
			notify({ title: `Ariza #${claim.number}: ${saved.status_display}`, text: 'Mijozga xabar yuborilmoqda' });
			onClose();
		} catch (err) {
			const message = getApiErrorMessage(err, "Saqlab bo'lmadi");
			setError(message);
			// `detail`: the claim itself can't take this action any more, so the form is about to disappear.
			if (isAxiosError(err) && err.response?.data?.detail) notify({ title: 'Xatolik', text: message });
		}
	}

	return (
		<form onSubmit={handleSubmit} className='mb-5 rounded-[3px] border border-ca-field-border bg-ca-silver p-4'>
			<h4 className='mb-3 text-sm font-semibold'>{form.title}</h4>
			<label htmlFor='claim-reply-text' className='mb-1 block font-semibold text-ca-heading'>
				{action === 'reject' ? 'Otkaz sababi (majburiy)' : 'Mijozga boradigan xabar'}
			</label>
			<Textarea
				id='claim-reply-text'
				ref={textRef}
				rows={4}
				maxLength={MAX_TEXT}
				value={text}
				disabled={mutation.isPending}
				placeholder={action === 'reject' ? 'Nega qabul qilinmaganini yozing' : undefined}
				onChange={(e) => setText(e.target.value)}
			/>
			<div className='text-right'>
				{text.length} / {MAX_TEXT}
			</div>

			{action === 'reject' && (
				<div className='mt-1 flex flex-wrap gap-1.5'>
					{REJECT_REASONS.map((reason) => (
						<button
							key={reason}
							type='button'
							disabled={mutation.isPending}
							className='rounded-[3px] border border-ca-field-border px-2.5 py-1 text-left text-ca-heading hover:bg-ca-muted'
							onClick={() => {
								setText(reason);
								textRef.current?.focus();
							}}
						>
							{reason}
						</button>
					))}
				</div>
			)}

			{form.withImages && (
				<div className='mt-3'>
					<div className='mb-1 font-semibold text-ca-heading'>
						Rasm biriktirish (ixtiyoriy, {MAX_IMAGES} tagacha)
					</div>
					<div className='flex flex-wrap gap-2'>
						{images.map((image, index) => (
							<div key={image.url} className='relative'>
								<img src={image.url} alt={image.file.name} className='h-[72px] w-[72px] rounded-[3px] object-cover' />
								<button
									type='button'
									aria-label={`${index + 1}-rasmni olib tashlash`}
									disabled={mutation.isPending}
									className='absolute top-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-[3px] bg-black/70 text-white'
									onClick={() => {
										URL.revokeObjectURL(image.url);
										setImages((prev) => prev.filter((other) => other !== image));
									}}
								>
									<FaTimes />
								</button>
							</div>
						))}
						{images.length < MAX_IMAGES && (
							<label className='flex h-[72px] w-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[3px] border border-dashed border-ca-field-border-strong text-center focus-within:border-ca-theme hover:bg-ca-muted'>
								<FaPlus />
								Rasm
								<input
									type='file'
									multiple
									accept={IMAGE_TYPES.join(',')}
									aria-label="Rasm qo'shish"
									disabled={mutation.isPending}
									className='sr-only'
									onChange={handleFiles}
								/>
							</label>
						)}
					</div>
				</div>
			)}

			{error && (
				<p role='alert' className='mt-3 text-ca-red'>
					{error}
				</p>
			)}
			<div className='mt-4 flex justify-end gap-2'>
				<Button type='button' variant='white' disabled={mutation.isPending} onClick={onClose}>
					Bekor qilish
				</Button>
				<Button type='submit' variant={form.variant} loading={mutation.isPending} disabled={!text.trim()}>
					{form.submit}
				</Button>
			</div>
		</form>
	);
}
