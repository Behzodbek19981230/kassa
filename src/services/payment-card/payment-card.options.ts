import type { ComboboxLoadParams, ComboboxLoadResult } from '@/components/ui';
import { paymentCardService } from '@/services/payment-card/payment-card.service';
import { paymentCardLabel } from '@/services/payment-card/payment-card.types';

/** Active store cards the current user may take payments on (`mine`), for a card Combobox: searched and paged on the server. */
export async function loadPaymentCardOptions({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> {
	const result = await paymentCardService.list({
		mine: true,
		is_active: true,
		search: search || undefined,
		page,
		limit: 20,
	});
	return {
		options: result.results.map((card) => ({ value: String(card.id), label: paymentCardLabel(card) })),
		hasMore: result.pagination.currentPage < result.pagination.lastPage,
	};
}

type Amount = string | number | null | undefined;

/** Money paid by card lands on a store card, so a card has to be picked when the card amount is above 1 (the backend's rule). */
export function needsPaymentCard(card: Amount) {
	return (Number(card) || 0) > 1;
}
