import { useState } from 'react';
import {
	Button,
	Combobox,
	FormField,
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
import { loadWarehouseProductOptions } from '@/pages/Logistics/options';
import { useLinkLogisticsProductMutation } from '@/services/logistics/logistics.queries';

interface LinkProductModalProps {
	/** The logistics product to link to one of our own. */
	product: { id: number; code: string; name: string };
	onClose: () => void;
}

export default function LinkProductModal({ product, onClose }: LinkProductModalProps) {
	const { notify } = useNotification();
	const mutation = useLinkLogisticsProductMutation();
	const [warehouse, setWarehouse] = useState('');
	const [formError, setFormError] = useState('');

	async function handleSave() {
		if (!warehouse) return setFormError('Bizdagi tovarni tanlang');
		setFormError('');
		try {
			await mutation.mutateAsync({ id: product.id, warehouse: Number(warehouse) });
			notify({ title: "Tovar bog'landi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Bog'lashda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>
						Tovarga bog'lash: {product.code}, {product.name}
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormError message={formError} />
					<FormField label='Bizdagi tovar' required horizontal={false} className='mb-0'>
						<Combobox value={warehouse} onChange={setWarehouse} loadOptions={loadWarehouseProductOptions} wrapOptions />
					</FormField>
				</ModalBody>
				<ModalFooter>
					<Button variant='white' onClick={onClose}>
						Bekor qilish
					</Button>
					<Button variant='success' loading={mutation.isPending} onClick={handleSave}>
						Saqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
