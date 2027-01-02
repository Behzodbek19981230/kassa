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
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { Filter, FormError, Pair, Td, Th } from '@/pages/Logistics/components/shared';
import { customsSum, perKgText } from '@/pages/Logistics/customs';
import { formatCount } from '@/pages/Logistics/money';
import { loadActiveCompanyOptions } from '@/pages/Logistics/options';
import { useLogisticsActionMutation } from '@/services/logistics/logistics.queries';
import { logisticsService } from '@/services/logistics/logistics.service';
import type { DocumentExpense, ExpenseUpdatePayload, TripItem } from '@/services/logistics/logistics.types';

interface EditCustomsModalProps {
	expense: DocumentExpense;
	items: TripItem[];
	/** Goods straight from the factory are charged by what was counted, the rest by what was sent. */
	byCounted: boolean;
	isCounted: boolean;
	/** Dollars per 1 yuan. */
	rate: number;
	onClose: () => void;
}

/** A `per_kg` customs row is changed through the price of 1 kg of each product; only the changes are sent. */
export default function EditCustomsModal({ expense, items, byCounted, isCounted, rate, onClose }: EditCustomsModalProps) {
	const { notify } = useNotification();
	const mutation = useLogisticsActionMutation();
	const [initial] = useState(() => ({
		prices: Object.fromEntries(items.map((item) => [item.id, perKgText(item.customs_kg_dollar)])),
		company: String(expense.logistics_company ?? ''),
	}));
	const [prices, setPrices] = useState<Record<number, string>>(initial.prices);
	const [company, setCompany] = useState(initial.company);
	const [formError, setFormError] = useState('');

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const unpriced = items.find((item) => !(Number(prices[item.id]) > 0));
		if (unpriced) return setFormError(`Rastamojka majburiy, 1 kg narxini yozing: ${codeLabel(unpriced)}`);
		setFormError('');
		const changed = items
			.filter((item) => Number(prices[item.id]) !== Number(initial.prices[item.id]))
			.map((item) => ({ id: item.id, customs_kg_dollar: String(Number(prices[item.id])) }));
		const payload: ExpenseUpdatePayload = {
			...(changed.length > 0 && { items: changed }),
			...(company !== initial.company && { logistics_company: Number(company) }),
		};
		if (Object.keys(payload).length === 0) return onClose();
		try {
			await mutation.mutateAsync(() => logisticsService.updateExpense(expense.id, payload));
			notify({ title: "Rastamojka o'zgartirildi" });
			onClose();
		} catch (err) {
			setFormError(getApiErrorMessage(err, "Rastamojkani o'zgartirishda xatolik yuz berdi"));
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-[800px]'>
				<ModalHeader>
					<ModalTitle>Rastamojkani o'zgartirish</ModalTitle>
				</ModalHeader>
				<form onSubmit={handleSubmit} noValidate>
					<ModalBody>
						<FormError message={formError} />
						{isCounted && (
							<p className='mb-3'>
								Asl narx va qarz qayta hisoblanadi. Sotilgan tovarga tushgan qismi Logistika tuzatishiga yoziladi.
							</p>
						)}
						<div className='overflow-x-auto'>
							<Table>
								<TableHeader>
									<TableRow>
										<Th>Tovar kodi</Th>
										<Th num>Soni</Th>
										<Th num>1 tasi, kg</Th>
										<Th num>1 kg ($)</Th>
										<Th num>Rastamojka</Th>
									</TableRow>
								</TableHeader>
								<TableBody>
									{items.map((item) => {
										const quantity = Number(byCounted ? item.counted_quantity : item.quantity);
										return (
											<TableRow key={item.id}>
												<Td strong>{codeLabel(item)}</Td>
												<Td num>{formatCount(quantity)}</Td>
												<Td num>{formatNumber(Number(item.weight_kg ?? 0), 3)}</Td>
												<Td num>
													<PriceInput
														aria-label={`${codeLabel(item)}: rastamojka 1 kg narxi`}
														className='text-right'
														decimals={4}
														value={prices[item.id] ?? ''}
														onChange={(value) => setPrices((prev) => ({ ...prev, [item.id]: value }))}
													/>
												</Td>
												<Td num>
													<Pair sum={customsSum(prices[item.id], item.weight_kg, quantity, rate)} />
												</Td>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</div>
						<div className='mt-3 max-w-xs'>
							<Filter label="Kimga to'lanadi">
								<Combobox
									value={company}
									selectedLabel={company === initial.company ? (expense.logistics_company_name ?? '') : undefined}
									placeholder={company ? undefined : (expense.logistics_company_name ?? undefined)}
									onChange={(value) => value && setCompany(value)}
									loadOptions={loadActiveCompanyOptions}
								/>
							</Filter>
						</div>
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
