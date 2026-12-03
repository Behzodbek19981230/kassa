import { useState } from 'react';
import { useCurrentCompany } from '@/lib/company';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import type { CatalogProduct } from '@/pages/CatalogPage/catalog';
import AddToCartModal from '@/pages/PlaceOrderPage/components/AddToCartModal';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';

interface CatalogProductModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	product: CatalogProduct;
	clientId: number | null;
	/** Pieces already in the client's cart, by product card (warehouse) id. */
	cartCounts: Map<number, number>;
}

/** The order page's "add to cart" modal with a size + type picker on top. */
export default function CatalogProductModal({ open, setOpen, product, clientId, cartCounts }: CatalogProductModalProps) {
	const { exchangeRate, canWrite } = useCurrentCompany();
	const { isSuperAdmin } = usePermissions();
	const [selected, setSelected] = useState(product.variants[0]);

	const header = (
		<>
			{clientId === null && (
				<p role='alert' className='mb-3 rounded-[3px] bg-amber-100 px-3 py-2 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-400'>
					Avval tepada mijozni tanlang yoki yangi mijoz qo'shing.
				</p>
			)}
			<div className='mb-4 flex flex-col gap-2 rounded-[3px] bg-ca-silver p-3'>
				<div className='flex items-center justify-between'>
					<span className='font-semibold text-ca-heading'>Dollar kursi:</span>
					<span className='font-bold text-ca-heading'>{formatNumber(Number(exchangeRate?.dollar ?? 0))}</span>
				</div>
				<div className='flex items-center justify-between'>
					<span className='font-semibold text-ca-heading'>Model:</span>
					<span className='truncate font-bold text-ca-red'>{product.brandName}</span>
				</div>
				<div className='flex items-center justify-between'>
					<span className='font-semibold text-ca-heading'>Nomi:</span>
					<span className='truncate font-bold text-ca-red'>{product.name}</span>
				</div>
			</div>

			<fieldset>
				<legend className='mb-2 font-semibold text-ca-heading'>
					O'lcham va tip <span className='text-ca-red'>*</span>
				</legend>
				<div className='grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2'>
					{product.variants.map((variant) => {
						const isSelected = variant.id === selected.id;
						const inCart = cartCounts.get(catalogCardId(variant)) ?? 0;
						return (
							<button
								key={variant.id}
								type='button'
								aria-pressed={isSelected}
								onClick={() => setSelected(variant)}
								className={cn(
									'flex min-h-16 cursor-pointer flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left ring-ca-theme',
									isSelected ? 'border-ca-theme bg-ca-theme/15 ring-1' : 'border-ca-field-border hover:border-ca-theme',
								)}
							>
								<span className='text-sm font-bold text-ca-heading'>
									{formatNumber(variant.size)} · {variant.type_name ?? '-'}
								</span>
								<span>{formatNumber(variant.count)} ta mavjud</span>
								{/* real_price is the cost price, which only Super Admin sees anywhere in the app. */}
								{isSuperAdmin && (
									<span className='font-semibold text-ca-green'>Asl narxi: {formatNumber(variant.real_price, 2)} $</span>
								)}
								{inCart > 0 && (
									<span className='font-semibold text-ca-orange'>Savatda: {formatNumber(inCart)} ta</span>
								)}
							</button>
						);
					})}
				</div>
			</fieldset>
		</>
	);

	return (
		<AddToCartModal
			open={open}
			setOpen={setOpen}
			variant={{
				brandName: product.brandName,
				categoryName: product.name,
				size: selected.size,
				typeName: selected.type_name,
				rows: [selected],
			}}
			clientId={canWrite ? clientId : null}
			header={header}
		/>
	);
}
