import { useState } from 'react';
import {
	Button,
	Combobox,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { Difference } from '@/pages/Logistics/components/Difference';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import { Filter, FormError, Td, Th } from '@/pages/Logistics/components/shared';
import CostPreview from '@/pages/Logistics/CountPage/CostPreview';
import { formatCount } from '@/pages/Logistics/money';
import { PAYER_OPTIONS } from '@/pages/Logistics/options';
import { logisticsService } from '@/services/logistics/logistics.service';
import { useLogisticsActionMutation } from '@/services/logistics/logistics.queries';
import type { ShortagePayer, TripDetail } from '@/services/logistics/logistics.types';

/** Super Admin's check of a saved count; confirming it puts the goods into our sklad. */
export default function ConfirmTripModal({ trip, onClose }: { trip: TripDetail; onClose: () => void }) {
	const { notify } = useNotification();
	const mutation = useLogisticsActionMutation();
	const [payer, setPayer] = useState<ShortagePayer>(trip.shortage_payer ?? 'consignor');

	// What is on screen is what gets confirmed: the backend refuses it if the trip was recounted meanwhile.
	const items = trip.items.map((item) => ({ id: item.id, counted: Number(item.counted_quantity) }));
	// Only for goods straight from the factory; otherwise the reason is given later under "Skladga kirim".
	const showPayer = trip.cargo !== null && trip.items.some((item) => Number(item.difference) < 0);

	async function handleConfirm() {
		try {
			await mutation.mutateAsync(() =>
				logisticsService.confirmTrip(trip.id, { items, ...(showPayer && { shortage_payer: payer }) }),
			);
		} catch {
			return; // shown above the table
		}
		notify({ title: 'Tasdiqlandi, tovar skladga kirdi' });
		onClose();
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-[1100px]'>
				<ModalHeader>
					<ModalTitle>Sanoqni tasdiqlash: {trip.number}</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormError
						message={mutation.error ? getApiErrorMessage(mutation.error, 'Tasdiqlashda xatolik yuz berdi') : ''}
					/>
					{trip.counted_by_name && <p className='mb-2'>Sanagan: {trip.counted_by_name}</p>}
					<div className='mb-4 overflow-x-auto'>
						<Table>
							<TableHeader>
								<TableRow>
									<Th>Tovar kodi</Th>
									<Th>Bizdagi tovar</Th>
									<Th num>Jo'natilgan</Th>
									<Th num>Sanaldi</Th>
									<Th num>Farq</Th>
								</TableRow>
							</TableHeader>
							<TableBody>
								{trip.items.map((item) => (
									<TableRow key={item.id}>
										<Td strong>{item.code}</Td>
										<Td>{item.warehouse_name || "Bog'lanmagan"}</Td>
										<Td num>{formatCount(item.quantity)}</Td>
										<Td num strong>
											{formatCount(item.counted_quantity)}
										</Td>
										<Td num strong>
											<Difference value={item.difference} />
										</Td>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
					{showPayer && (
						<div className='mb-4 max-w-xs'>
							<Filter label="Kamomadni kim to'laydi">
								<Combobox
									value={payer}
									onChange={(value) => value && setPayer(value as ShortagePayer)}
									options={PAYER_OPTIONS}
								/>
							</Filter>
						</div>
					)}
					{trip.expenses && <ExpensesTable expenses={trip.expenses} />}
					<CostPreview tripId={trip.id} payload={{ items }} stale={false} />
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Bekor qilish
					</Button>
					<Button type='button' variant='success' loading={mutation.isPending} onClick={handleConfirm}>
						Tasdiqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
