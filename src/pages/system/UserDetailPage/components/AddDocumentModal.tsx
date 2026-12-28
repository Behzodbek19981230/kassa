import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
	Button,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { FILE_ACCEPT, fileError } from '@/pages/system/UserDetailPage/files';
import { useCreateUserDocumentMutation } from '@/services/user-document/user-document.queries';

const documentFormSchema = z.object({
	name: z.string().trim().min(1, 'Nomi kiritilishi shart'),
	file: z
		.custom<File | null>()
		.superRefine((file, ctx) => {
			const message = file ? fileError(file) : 'Fayl tanlanishi shart';
			if (message) ctx.addIssue({ code: 'custom', message });
		}),
});

type DocumentFormValues = z.infer<typeof documentFormSchema>;

interface AddDocumentModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	userId: number;
	onAdded: () => void;
}

export default function AddDocumentModal({ open, setOpen, userId, onAdded }: AddDocumentModalProps) {
	const { notify } = useNotification();
	const [formError, setFormError] = useState('');
	const createMutation = useCreateUserDocumentMutation();
	const {
		register,
		control,
		handleSubmit,
		getValues,
		setValue,
		formState: { errors },
	} = useForm<DocumentFormValues>({
		resolver: zodResolver(documentFormSchema),
		defaultValues: { name: '', file: null },
	});

	const onSubmit = handleSubmit(async ({ name, file }) => {
		if (!file) return;
		setFormError('');
		try {
			await createMutation.mutateAsync({ user: userId, name, file });
			notify({ title: "Hujjat qo'shildi" });
			onAdded();
			setOpen(false);
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Hujjatni qo'shib bo'lmadi"));
		}
	});

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle>Hujjat qo'shish</ModalTitle>
				</ModalHeader>
				<form onSubmit={onSubmit} noValidate>
					<ModalBody>
						{formError && (
							<div
								role='alert'
								className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'
							>
								{formError}
							</div>
						)}
						<FormField label='Fayl' htmlFor='document-file' error={errors.file?.message} required horizontal={false}>
							<Controller
								name='file'
								control={control}
								render={({ field }) => (
									<input
										ref={field.ref}
										id='document-file'
										type='file'
										accept={FILE_ACCEPT}
										onBlur={field.onBlur}
										onChange={(e) => {
											const file = e.target.files?.[0] ?? null;
											setValue('file', file, { shouldValidate: true });
											// The file's own name is a fair first guess for the document's.
											if (file && !getValues('name').trim()) {
												setValue('name', file.name.replace(/\.[^.]+$/, ''), { shouldValidate: true });
											}
										}}
										className='block w-full text-xs'
									/>
								)}
							/>
							<p className='mt-1 text-[11px] text-ca-text'>PDF, JPG, PNG, WEBP, DOC yoki DOCX, 10 MB gacha</p>
						</FormField>
						<FormField
							label='Nomi'
							htmlFor='document-name'
							error={errors.name?.message}
							required
							horizontal={false}
							className='mb-0'
						>
							<Input id='document-name' placeholder='Masalan: Pasport nusxasi' {...register('name')} />
						</FormField>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={() => setOpen(false)}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={createMutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
