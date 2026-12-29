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
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { FormError } from '@/pages/Logistics/components/shared';
import { changedFields } from '@/pages/Logistics/FirmsPage/changedFields';
import { loadCountryOptions } from '@/pages/Logistics/options';
import {
	useCreateLogisticsCompanyMutation,
	useUpdateLogisticsCompanyMutation,
} from '@/services/logistics-company/logistics-company.queries';
import type { LogisticsCompany } from '@/services/logistics-company/logistics-company.types';

interface FirmFormModalProps {
	/** The company to edit; a new one is added when left out. */
	firm?: LogisticsCompany;
	/** The loaded companies, to warn about a name that is already there. */
	firms: LogisticsCompany[];
	onClose: () => void;
}

export default function FirmFormModal({ firm, firms, onClose }: FirmFormModalProps) {
	const { notify } = useNotification();
	const createMutation = useCreateLogisticsCompanyMutation();
	const updateMutation = useUpdateLogisticsCompanyMutation();
	const [formError, setFormError] = useState('');
	const [values, setValues] = useState({
		name: firm?.name ?? '',
		country: firm?.country ? String(firm.country) : '',
		contact_person: firm?.contact_person ?? '',
		phone: firm?.phone ?? '',
		address: firm?.address ?? '',
		invoice_number: firm?.invoice_number ?? '',
	});
	const set = (patch: Partial<typeof values>) => setValues((prev) => ({ ...prev, ...patch }));

	// The backend accepts a second company with the same name, so this only warns.
	const name = values.name.trim().toLowerCase();
	const isDuplicate = name !== '' && firms.some((other) => other.id !== firm?.id && other.name.trim().toLowerCase() === name);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!values.name.trim()) return setFormError('Firma nomini kiriting');
		if (!values.country) return setFormError('Davlatni tanlang');
		setFormError('');
		const payload = {
			name: values.name.trim(),
			country: Number(values.country),
			contact_person: values.contact_person.trim(),
			phone: values.phone.trim(),
			address: values.address.trim(),
			invoice_number: values.invoice_number.trim(),
		};
		try {
			if (firm) {
				const changes = changedFields(payload, firm);
				if (Object.keys(changes).length > 0) await updateMutation.mutateAsync({ id: firm.id, payload: changes });
			} else {
				await createMutation.mutateAsync({ ...payload, is_active: true });
			}
			notify({ title: 'Firma saqlandi' });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{firm ? `Firma: ${firm.name}` : 'Yangi firma'}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid gap-3 sm:grid-cols-2'>
							<FormField label='Firma nomi' required htmlFor='firm-name' horizontal={false} className='mb-0'>
								<Input id='firm-name' value={values.name} onChange={(e) => set({ name: e.target.value })} />
								{isDuplicate && (
									<p role='status' className='mt-1 text-[11px] text-ca-orange'>
										Bunday nomli firma bor
									</p>
								)}
							</FormField>
							<FormField label='Davlat' required horizontal={false} className='mb-0'>
								<Combobox
									value={values.country}
									selectedLabel={firm?.country_detail?.name}
									onChange={(country) => set({ country })}
									loadOptions={loadCountryOptions}
								/>
							</FormField>
							<FormField label="Mas'ul shaxs" htmlFor='firm-contact' horizontal={false} className='mb-0'>
								<Input
									id='firm-contact'
									autoComplete='off'
									value={values.contact_person}
									onChange={(e) => set({ contact_person: e.target.value })}
								/>
							</FormField>
							{/* Any country's number, so no +998 mask. */}
							<FormField label='Telefon' htmlFor='firm-phone' horizontal={false} className='mb-0'>
								<Input
									id='firm-phone'
									type='tel'
									autoComplete='off'
									value={values.phone}
									onChange={(e) => set({ phone: e.target.value })}
								/>
							</FormField>
							<FormField label='Manzil' htmlFor='firm-address' horizontal={false} className='mb-0'>
								<Input
									id='firm-address'
									autoComplete='off'
									value={values.address}
									onChange={(e) => set({ address: e.target.value })}
								/>
							</FormField>
							<FormField label='Invoys raqami' htmlFor='firm-invoice' horizontal={false} className='mb-0'>
								<Input
									id='firm-invoice'
									value={values.invoice_number}
									onChange={(e) => set({ invoice_number: e.target.value })}
								/>
							</FormField>
						</div>
					</ModalBody>
					<ModalFooter>
						<Button type='button' variant='white' onClick={onClose}>
							Bekor qilish
						</Button>
						<Button type='submit' variant='success' loading={createMutation.isPending || updateMutation.isPending}>
							Saqlash
						</Button>
					</ModalFooter>
				</form>
			</ModalContent>
		</Modal>
	);
}
