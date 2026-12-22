import type { ReactNode } from 'react';
import PromoBadge from '@/components/PromoBadge';
import { Badge, Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, ModalTitle } from '@/components/ui';
import type { BadgeProps } from '@/components/ui/Badge';
import { formatDate } from '@/lib/date';
import { PROMO_STATE_LABELS, promoDaysLeftText, promoState } from '@/services/warehouse/warehouse-promo';
import type { WarehousePromoFields, WarehousePromoState } from '@/services/warehouse/warehouse.types';

const STATE_VARIANTS: Record<WarehousePromoState, BadgeProps['variant']> = {
	regular: 'default',
	scheduled: 'primary',
	active: 'success',
	expired: 'default',
};

interface PromoInfoModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	promo: WarehousePromoFields;
	/** "Tilla · 1212 · 24 / Karobka" */
	productLabel: string;
	/** The note and dates are still being fetched. */
	isLoading?: boolean;
	error?: string;
	onEdit?: () => void;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className='flex items-center justify-between gap-4 border-b border-ca-border py-2.5 last:border-b-0'>
			<span>{label}</span>
			<span className='text-right text-[13px] font-bold text-ca-heading'>{children}</span>
		</div>
	);
}

/** Opened from a catalog status badge: its dates and note. */
export default function PromoInfoModal({ open, setOpen, promo, productLabel, isLoading, error, onEdit }: PromoInfoModalProps) {
	const state = promoState(promo);
	const daysLeft = promoDaysLeftText(promo.promo_until);

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-[440px]' aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle className='flex items-center gap-3'>
						<PromoBadge status={promo.promo_status ?? 'regular'} size='lg' />
						<Badge variant={STATE_VARIANTS[state]} className='py-1 text-[11px]'>
							{PROMO_STATE_LABELS[state]}
						</Badge>
					</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<InfoRow label='Mahsulot'>{productLabel}</InfoRow>
					{isLoading ? (
						<p className='py-4 text-center'>Yuklanmoqda...</p>
					) : error ? (
						<p className='py-4 text-center text-ca-red'>{error}</p>
					) : (
						<>
							<InfoRow label='Boshlanish'>{formatDate(promo.promo_from, '—')}</InfoRow>
							<InfoRow label='Tugash'>
								{formatDate(promo.promo_until, 'Muddatsiz')}
								{daysLeft && <span className='font-semibold text-ca-red'> ({daysLeft})</span>}
							</InfoRow>
							{promo.promo_note && (
								<p className='mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-[13px] break-words whitespace-pre-line text-amber-800 dark:text-amber-200'>
									<b>Izoh:</b> {promo.promo_note}
								</p>
							)}
						</>
					)}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={() => setOpen(false)}>
						Yopish
					</Button>
					{onEdit && (
						<Button type='button' variant='primary' onClick={onEdit}>
							O'zgartirish
						</Button>
					)}
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
