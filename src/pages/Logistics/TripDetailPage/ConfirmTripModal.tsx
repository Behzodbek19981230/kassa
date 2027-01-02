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
	PriceInput,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { Difference } from '@/pages/Logistics/components/Difference';
import ExpensesTable from '@/pages/Logistics/components/ExpensesTable';
import { Filter, FormError, Pair, Td, Th } from '@/pages/Logistics/components/shared';
import CostPreview from '@/pages/Logistics/CountPage/CostPreview';
import { customsSum, perKgText, savedCustomsCompany } from '@/pages/Logistics/customs';
import { formatCount, toDollarPerYuan } from '@/pages/Logistics/money';
import { loadActiveCompanyOptions, PAYER_OPTIONS } from '@/pages/Logistics/options';
import { useDebouncedPayload } from '@/pages/Logistics/useCalculation';
import { logisticsService } from '@/services/logistics/logistics.service';
import { useLogisticsActionMutation } from '@/services/logistics/logistics.queries';
import type { ShortagePayer, TripDetail } from '@/services/logistics/logistics.types';

/** Super Admin's check of a saved count; confirming it puts the goods into our sklad. */
export default function ConfirmTripModal({ trip, onClose }: { trip: TripDetail; onClose: () => void }) {
	const { notify } = useNotification();
	const mutation = useLogisticsActionMutation();
	const [payer, setPayer] = useState<ShortagePayer>(trip.shortage_payer ?? 'consignor');

	const { yuanExchangeRate } = useCurrentCompany();
	const rate = toDollarPerYuan(yuanExchangeRate?.dollar_per_yuan ?? trip.rate);
	const [perKg, setPerKg] = useState<Record<number, string>>(() =>
		Object.fromEntries(trip.items.map((item) => [item.id, perKgText(item.customs_kg_dollar)])),
	);
	const [savedCompany] = useState(() => savedCustomsCompany(trip.expenses));
	const [company, setCompany] = useState(savedCompany.company);
	const [customsError, setCustomsError] = useState('');

	// What is on screen is what gets confirmed: the backend refuses it if the trip was recounted meanwhile.
	const items = trip.items.map((item) => ({
		id: item.id,
		counted: Number(item.counted_quantity),
		...(Number(perKg[item.id]) > 0 && { customs_kg_dollar: String(Number(perKg[item.id])) }),
	}));
	const customsCompany = company ? { customs_company: Number(company) } : {};
	const preview = useDebouncedPayload({ items, ...customsCompany });
	// Only for goods straight from the factory; otherwise the reason is given later under "Skladga kirim".
	const showPayer = trip.cargo !== null && trip.items.some((item) => Number(item.difference) < 0);

	async function handleConfirm() {
		const unpriced = trip.items.find((item) => !(Number(perKg[item.id]) > 0));
		if (unpriced) return setCustomsError(`Rastamojka majburiy, 1 kg narxini yozing: ${codeLabel(unpriced)}`);
		if (!company && !savedCompany.companyName) return setCustomsError("Rastamojka kimga to'lanishini tanlang");
		setCustomsError('');
		try {
			await mutation.mutateAsync(() =>
				logisticsService.confirmTrip(trip.id, {
					items,
					...customsCompany,
					...(showPayer && { shortage_payer: payer }),
				}),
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
						message={
							customsError ||
							(mutation.error ? getApiErrorMessage(mutation.error, 'Tasdiqlashda xatolik yuz berdi') : '')
						}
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
									<Th num>Rastamojka, 1 kg ($)</Th>
									<Th num>Rastamojka</Th>
								</TableRow>
							</TableHeader>
							<TableBody>
								{trip.items.map((item) => (
									<TableRow key={item.id}>
										<Td strong>{codeLabel(item)}</Td>
										<Td>{item.warehouse_name || "Bog'lanmagan"}</Td>
										<Td num>{formatCount(item.quantity)}</Td>
										<Td num strong>
											{formatCount(item.counted_quantity)}
										</Td>
										<Td num strong>
											<Difference value={item.difference} />
										</Td>
										<Td num>
											<PriceInput
												aria-label={`${codeLabel(item)}: rastamojka 1 kg narxi`}
												className='text-right'
												placeholder='0.00'
												decimals={4}
												value={perKg[item.id] ?? ''}
												onChange={(value) => {
													setPerKg((prev) => ({ ...prev, [item.id]: value }));
													setCustomsError('');
												}}
											/>
										</Td>
										<Td num>
											<Pair
												sum={customsSum(
													perKg[item.id],
													item.weight_kg,
													Number(trip.cargo !== null ? item.counted_quantity : item.quantity),
													rate,
												)}
											/>
										</Td>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
					<div className='mb-4 max-w-xs'>
						<Filter label="Rastamojka kimga to'lanadi">
							<Combobox
								value={company}
								selectedLabel={company === savedCompany.company ? savedCompany.companyName : undefined}
								placeholder={savedCompany.companyName || 'Tanlang'}
								onChange={(value) => {
									setCompany(value);
									setCustomsError('');
								}}
								loadOptions={loadActiveCompanyOptions}
							/>
						</Filter>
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
					<CostPreview tripId={trip.id} payload={preview.payload} stale={preview.isWaiting} />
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
