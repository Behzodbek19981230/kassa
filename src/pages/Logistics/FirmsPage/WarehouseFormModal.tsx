import { isAxiosError } from 'axios';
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
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { FormError } from '@/pages/Logistics/components/shared';
import { changedFields } from '@/pages/Logistics/FirmsPage/changedFields';
import { loadCountryOptions } from '@/pages/Logistics/options';
import type { LogisticsCompany } from '@/services/logistics-company/logistics-company.types';
import {
	useCreateLogisticsWarehouseMutation,
	useUpdateLogisticsWarehouseMutation,
} from '@/services/logistics-warehouse/logistics-warehouse.queries';
import type { LogisticsWarehouse } from '@/services/logistics-warehouse/logistics-warehouse.types';

/** The backend's only error about the whole record: this company already has a warehouse with this country and name. */
const isDuplicateError = (err: unknown) =>
	isAxiosError(err) && err.response?.status === 400 && Boolean(err.response.data?.non_field_errors);

interface WarehouseFormModalProps {
	firm: LogisticsCompany;
	/** The warehouse to edit; a new one is added when left out. */
	warehouse?: LogisticsWarehouse;
	onSaved: () => void;
	onClose: () => void;
}

export default function WarehouseFormModal({ firm, warehouse, onSaved, onClose }: WarehouseFormModalProps) {
	const { notify } = useNotification();
	const { companyId } = useCurrentCompany();
	const createMutation = useCreateLogisticsWarehouseMutation();
	const updateMutation = useUpdateLogisticsWarehouseMutation();
	const [formError, setFormError] = useState('');
	// A new warehouse starts with its company's country.
	const initialCountry = warehouse ? warehouse.country : firm.country;
	const [values, setValues] = useState({
		name: warehouse?.name ?? '',
		country: initialCountry ? String(initialCountry) : '',
		phone: warehouse?.phone ?? '',
		address: warehouse?.address ?? '',
	});
	const set = (patch: Partial<typeof values>) => setValues((prev) => ({ ...prev, ...patch }));

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!values.name.trim()) return setFormError('Sklad nomini kiriting');
		if (!values.country) return setFormError('Davlatni tanlang');
		const company = firm.company ?? companyId;
		if (!company) return setFormError("Kompaniya aniqlanmadi. Sahifani yangilab qayta urinib ko'ring.");
		setFormError('');
		const payload = {
			name: values.name.trim(),
			country: Number(values.country),
			phone: values.phone.trim(),
			address: values.address.trim(),
		};
		try {
			if (warehouse) {
				const changes = changedFields(payload, warehouse);
				if (Object.keys(changes).length > 0) await updateMutation.mutateAsync({ id: warehouse.id, payload: changes });
			} else {
				await createMutation.mutateAsync({ ...payload, company, logistics_company: firm.id, is_active: true });
			}
			notify({ title: 'Sklad saqlandi' });
			onSaved();
			onClose();
		} catch (err) {
			setFormError(isDuplicateError(err) ? 'Bunday sklad bor' : getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>{warehouse ? `Sklad: ${warehouse.name}` : 'Yangi sklad'}</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						<div className='grid gap-3 sm:grid-cols-2'>
							<FormField label='Logistika firmasi' htmlFor='warehouse-firm' horizontal={false} className='mb-0 sm:col-span-2'>
								<Input id='warehouse-firm' readOnly value={firm.name} />
							</FormField>
							<FormField label='Sklad nomi' required htmlFor='warehouse-name' horizontal={false} className='mb-0'>
								<Input id='warehouse-name' value={values.name} onChange={(e) => set({ name: e.target.value })} />
							</FormField>
							<FormField label='Davlat' required horizontal={false} className='mb-0'>
								<Combobox
									value={values.country}
									selectedLabel={(warehouse ?? firm).country_detail?.name}
									onChange={(country) => set({ country })}
									loadOptions={loadCountryOptions}
								/>
							</FormField>
							{/* Any country's number, so no +998 mask. */}
							<FormField label='Telefon' htmlFor='warehouse-phone' horizontal={false} className='mb-0'>
								<Input
									id='warehouse-phone'
									type='tel'
									autoComplete='off'
									value={values.phone}
									onChange={(e) => set({ phone: e.target.value })}
								/>
							</FormField>
							<FormField label='Manzil' htmlFor='warehouse-address' horizontal={false} className='mb-0'>
								<Input
									id='warehouse-address'
									autoComplete='off'
									value={values.address}
									onChange={(e) => set({ address: e.target.value })}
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
