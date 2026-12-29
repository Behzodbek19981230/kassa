import { useState } from 'react';
import {
	Button,
	Combobox,
	FormField,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { FormError } from '@/pages/Logistics/components/shared';
import { loadTypeSkladOptions } from '@/pages/Logistics/options';
import { useCreateStockCheckMutation, useUpdateStockCheckNoteMutation } from '@/services/stock-check/stock-check.queries';
import type { StockCheck } from '@/services/stock-check/stock-check.types';

const NOTE_MAX_LENGTH = 255;

export function CreateCheckModal({ onCreated, onClose }: { onCreated: (check: StockCheck) => void; onClose: () => void }) {
	const mutation = useCreateStockCheckMutation();
	const [sklad, setSklad] = useState('');
	const [note, setNote] = useState('');
	const [formError, setFormError] = useState('');

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!sklad) return setFormError('Skladni tanlang');
		setFormError('');
		try {
			onCreated(await mutation.mutateAsync({ type_sklad: Number(sklad), note: note.trim() }));
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Tekshiruvni boshlab bo'lmadi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Yangi tekshiruv</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid gap-3 sm:grid-cols-2'>
							<FormField label='Sklad' required horizontal={false} className='mb-0'>
								<Combobox value={sklad} onChange={setSklad} loadOptions={loadTypeSkladOptions} />
							</FormField>
							<FormField label='Izoh' htmlFor='check-note' horizontal={false} className='mb-0'>
								<Input
									id='check-note'
									maxLength={NOTE_MAX_LENGTH}
									placeholder='Yil yakuni'
									value={note}
									onChange={(e) => setNote(e.target.value)}
								/>
							</FormField>
						</div>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' disabled={mutation.isPending} onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={mutation.isPending}>
							Boshlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}

export function CheckNoteModal({ check, onClose }: { check: StockCheck; onClose: () => void }) {
	const mutation = useUpdateStockCheckNoteMutation(check.id);
	const [note, setNote] = useState(check.note);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		try {
			await mutation.mutateAsync(note.trim());
			onClose();
		} catch {
			// Shown in the form.
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Tekshiruv № {check.number}: izoh</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={mutation.error ? getApiErrorMessage(mutation.error, 'Saqlashda xatolik yuz berdi') : ''} />
						<Input aria-label='Izoh' maxLength={NOTE_MAX_LENGTH} value={note} onChange={(e) => setNote(e.target.value)} />
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={mutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
