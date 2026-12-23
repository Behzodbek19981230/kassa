import { useState } from 'react';
import { Combobox } from '@/components/ui';
import { loadPaymentCardOptions } from '@/services/payment-card/payment-card.options';
import { usePaymentCardQuery } from '@/services/payment-card/payment-card.queries';
import { paymentCardLabel, type PaymentCard } from '@/services/payment-card/payment-card.types';

type CardDetail = Pick<PaymentCard, 'id' | 'name' | 'last4'> & Partial<Pick<PaymentCard, 'owner_name'>>;

interface PaymentCardSelectProps {
	value: string;
	onChange: (value: string) => void;
	/** The card already saved on the record (edit forms): its id, and its detail when the API sends it. */
	savedCardId?: number | null;
	savedCardDetail?: CardDetail | null;
}

/** Active store card picker. Shows the picked card's name, or the saved card's in an edit form. */
export default function PaymentCardSelect({ value, onChange, savedCardId, savedCardDetail }: PaymentCardSelectProps) {
	const [picked, setPicked] = useState<{ id: string; label: string }>();
	// The saved card is fetched only when the record did not bring its detail along.
	const { data: fetchedCard } = usePaymentCardQuery(savedCardId && !savedCardDetail ? savedCardId : undefined);
	const savedCard = savedCardDetail ?? fetchedCard;

	const selectedLabel =
		picked?.id === value
			? picked.label
			: savedCard && String(savedCard.id) === value
				? paymentCardLabel(savedCard)
				: undefined;

	return (
		<Combobox
			value={value}
			onChange={(next, option) => {
				onChange(next);
				setPicked(option ? { id: next, label: option.label } : undefined);
			}}
			loadOptions={loadPaymentCardOptions}
			selectedLabel={selectedLabel}
			placeholder='Kartani tanlang...'
			searchPlaceholder='Karta qidirish...'
			emptyText="Sizga biriktirilgan karta topilmadi"
		/>
	);
}
