import { useEffect, useMemo, useRef, useState } from 'react';
import { FaExclamationTriangle, FaPlus, FaShoppingCart, FaStar } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
	Button,
	buttonProps,
	Combobox,
	type ComboboxLoadParams,
	type ComboboxLoadResult,
	Input,
	useNotification,
} from '@/components/ui';
import OpenDialogButton from '@/components/OpenDialogButton';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { buildCatalog, type CatalogProduct } from '@/pages/CatalogPage/catalog';
import CatalogCartModal from '@/pages/CatalogPage/components/CatalogCartModal';
import CatalogProductModal from '@/pages/CatalogPage/components/CatalogProductModal';
import CatalogPromoModal from '@/pages/CatalogPage/components/CatalogPromoModal';
import ProductCard from '@/pages/CatalogPage/components/ProductCard';
import ProductGallery from '@/pages/CatalogPage/components/ProductGallery';
import BlockedClientModal from '@/pages/PlaceOrderPage/components/BlockedClientModal';
import ConfirmSaleModal from '@/pages/PlaceOrderPage/components/ConfirmSaleModal';
import PayDebtModal from '@/pages/PlaceOrderPage/components/PayDebtModal';
import ClientFormModal from '@/pages/settings/ClientPage/components/ClientFormModal';
import { brandService } from '@/services/brand/brand.service';
import { useClientQuery } from '@/services/client/client.queries';
import { clientService } from '@/services/client/client.service';
import type { Client } from '@/services/client/client.types';
import { useOrderCartListQuery } from '@/services/order-cart/order-cart.queries';
import type { ConfirmSaleSummary } from '@/services/order-cart/order-cart.types';
import { productCategoryService } from '@/services/product-category/product-category.service';
import { catalogCardId } from '@/services/sklad-product/catalog-stock';
import { useWarehouseAllListInfiniteQuery } from '@/services/warehouse/warehouse.queries';

const SEARCH_DEBOUNCE_MS = 400;

/** "Katalog": the order page as product cards; the cart and the sale are the same as on /place-order. */
export default function CatalogPage() {
	const { companyId, canWrite } = useCurrentCompany();
	const navigate = useNavigate();
	const { notify } = useNotification();

	const [clientValue, setClientValue] = useState('');
	const clientId = clientValue ? Number(clientValue) : null;
	const [blockedClient, setBlockedClient] = useState<Client | null>(null);
	const loadedClients = useRef(new Map<string, Client>());
	const [product, setProduct] = useState<CatalogProduct | null>(null);
	const [galleryProduct, setGalleryProduct] = useState<CatalogProduct | null>(null);
	const [promoProduct, setPromoProduct] = useState<CatalogProduct | null>(null);
	const [checkout, setCheckout] = useState<'cart' | 'sale' | null>(null);
	const [belowPriceIds, setBelowPriceIds] = useState<number[]>([]);

	const [searchText, setSearchText] = useState('');
	const [search, setSearch] = useState('');
	const [brandFilter, setBrandFilter] = useState('');
	const [categoryFilter, setCategoryFilter] = useState('');

	useEffect(() => {
		const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchText]);

	const {
		data,
		isLoading,
		isFetching,
		isPlaceholderData,
		isFetchingNextPage,
		isFetchNextPageError,
		hasNextPage,
		fetchNextPage,
		isError,
		error,
	} = useWarehouseAllListInfiniteQuery({
		is_active: true,
		in_stock: true,
		promo_first: true,
		search: search || undefined,
		brand: brandFilter ? Number(brandFilter) : undefined,
		product_category: categoryFilter ? Number(categoryFilter) : undefined,
	});
	const { promo: promoProducts, brands } = useMemo(() => buildCatalog(data?.rawGroups ?? []), [data]);

	// Loads the next page when the end of the list comes near. A failed page waits for the retry button.
	const endRef = useRef<HTMLDivElement>(null);
	const canLoadMore = hasNextPage && !isFetching && !isFetchNextPageError;
	useEffect(() => {
		const end = endRef.current;
		if (!end || !canLoadMore) return;
		const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchNextPage(), {
			rootMargin: '600px',
		});
		observer.observe(end);
		return () => observer.disconnect();
	}, [canLoadMore, fetchNextPage]);

	const { data: selectedClient } = useClientQuery(clientId ?? undefined);
	const { data: cartData, isLoading: isCartLoading } = useOrderCartListQuery(
		{ client: clientId ?? undefined, is_active: true },
		clientId !== null,
	);
	const cartItems = useMemo(() => (clientId === null ? [] : (cartData?.results ?? [])), [clientId, cartData]);
	const cartTotalCount = cartItems.reduce((sum, item) => sum + item.count, 0);
	const cartTotalSum = cartItems.reduce(
		(sum, item) => sum + (Number(item.total_price) || item.count * Number(item.price)),
		0,
	);
	const cartCounts = useMemo(() => {
		const counts = new Map<number, number>();
		for (const item of cartItems) counts.set(item.warehouse, (counts.get(item.warehouse) ?? 0) + item.count);
		return counts;
	}, [cartItems]);

	const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await clientService.list({ search: search || undefined, page, limit: 20 });
		for (const client of result.results) loadedClients.current.set(String(client.id), client);
		return {
			options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const loadBrandOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await brandService.list({ search: search || undefined, page, limit: 20 });
		return {
			options: result.results.map((b) => ({ value: String(b.id), label: b.name })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	const loadCategoryOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
		const result = await productCategoryService.list({
			search: search || undefined,
			page,
			limit: 20,
			brand: brandFilter ? Number(brandFilter) : undefined,
		});
		return {
			options: result.results.map((c) => ({ value: String(c.id), label: c.name })),
			hasMore: result.pagination.currentPage < result.pagination.lastPage,
		};
	};

	// A blocked client can't get an order; show why instead of selecting them.
	function handleClientChange(value: string) {
		const client = loadedClients.current.get(value);
		if (client?.is_blocked) setBlockedClient(client);
		else setClientValue(value);
	}

	function handleBrandChange(value: string) {
		setBrandFilter(value);
		setCategoryFilter('');
	}

	function handleClearFilters() {
		setSearchText('');
		setSearch('');
		handleBrandChange('');
	}

	function handleSaleConfirmed(summary: ConfirmSaleSummary) {
		notify({ title: `Umumiy qarz: ${formatNumber(summary.total_debt, 2)} $` });
		setCheckout(null);
		setClientValue('');
		navigate('/customer-order-history');
	}

	const renderCards = (products: CatalogProduct[]) => (
		<div className='grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] sm:gap-4'>
			{products.map((item) => (
				<ProductCard
					key={item.key}
					product={item}
					inCart={item.variants.some((variant) => cartCounts.has(catalogCardId(variant)))}
					onOpen={() => setProduct(item)}
					onOpenImages={() => setGalleryProduct(item)}
					onOpenPromo={() => setPromoProduct(item)}
				/>
			))}
		</div>
	);

	return (
		<>
			<div className='z-20 -mx-[25px] -mt-5 mb-5 flex flex-wrap items-center gap-3 border-b border-ca-border bg-ca-silver-light px-[25px] py-3 sm:sticky sm:top-[54px]'>
				<div className='w-full sm:w-[300px]'>
					<Combobox
						value={clientValue}
						onChange={handleClientChange}
						loadOptions={loadClientOptions}
						selectedLabel={selectedClient?.fio}
						placeholder='Mijozni tanlang'
						clearable
					/>
				</div>
				{canWrite && (
					<OpenDialogButton
						element={(props) => <Button {...props} />}
						elementProps={buttonProps(
							<>
								<FaPlus className='mr-1.5' /> Mijoz qo'shish
							</>,
							'warning',
						)}
						dialog={ClientFormModal}
						dialogProps={{
							mode: 'create' as const,
							hideStatusFlags: true,
							onCreated: (client: Client) => setClientValue(String(client.id)),
						}}
					/>
				)}
				{clientId !== null && (
					<div className='flex items-center gap-3 text-xs whitespace-nowrap text-ca-heading'>
						<span>
							Qarzi ($):{' '}
							<span className='font-bold text-ca-red'>{formatNumber(selectedClient?.total_debt ?? 0)}</span>
						</span>
						{canWrite && companyId && (
							<OpenDialogButton
								element={(props) => <Button {...props} />}
								elementProps={buttonProps("Qarz to'lash", 'success')}
								dialog={PayDebtModal}
								dialogProps={{
									companyId,
									clientId,
									onPaid: () => navigate('/customer-order-history?tab=debt-repayments'),
								}}
							/>
						)}
					</div>
				)}
				<button
					type='button'
					onClick={() => setCheckout('cart')}
					aria-label={`Savatni ochish, ${cartItems.length} ta mahsulot`}
					className='relative ml-auto inline-flex h-11 w-[52px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-ca-red text-xl text-white hover:bg-[#cc4946]'
				>
					<FaShoppingCart />
					<span className='absolute -top-2 -right-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ca-red bg-white px-1.5 text-xs font-bold text-red-700'>
						{cartItems.length}
					</span>
				</button>
			</div>

			<div className='mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-ca-border bg-ca-silver-light p-4'>
				<div className='min-w-[220px] flex-[2]'>
					<label htmlFor='catalog-search' className='mb-1 block text-xs font-semibold text-ca-heading'>
						Qidirish
					</label>
					<Input
						id='catalog-search'
						type='search'
						placeholder='Nomi yoki model'
						value={searchText}
						onChange={(e) => setSearchText(e.target.value)}
					/>
				</div>
				<div className='min-w-[180px] flex-1'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Model</label>
					<Combobox
						value={brandFilter}
						onChange={handleBrandChange}
						loadOptions={loadBrandOptions}
						placeholder='Barcha modellar'
						clearable
					/>
				</div>
				<div className='min-w-[180px] flex-1'>
					<label className='mb-1 block text-xs font-semibold text-ca-heading'>Kategoriya</label>
					<Combobox
						value={categoryFilter}
						onChange={(value) => setCategoryFilter(value)}
						loadOptions={loadCategoryOptions}
						placeholder='Barcha kategoriyalar'
						clearable
					/>
				</div>
				<Button
					type='button'
					variant='white'
					disabled={!searchText && !brandFilter && !categoryFilter}
					onClick={handleClearFilters}
				>
					Tozalash
				</Button>
			</div>

			<div className={isPlaceholderData ? 'opacity-50' : undefined}>
				{promoProducts.length > 0 && (
					<section className='mb-6'>
						<div className='mb-4 flex items-baseline gap-2.5 rounded-lg bg-linear-to-r from-[#b45309] via-[#f59e0b] via-55% to-[#fbbf24] px-3.5 py-2.5 text-white'>
							<FaStar aria-hidden className='self-center text-lg' />
							<h2 className='text-lg font-bold text-white'>Maxsus takliflar</h2>
							{/* They come first, so the count is final once a normal product has loaded. */}
							{!(hasNextPage && brands.length === 0) && (
								<span className='text-sm'>{promoProducts.length} ta mahsulot</span>
							)}
						</div>
						{renderCards(promoProducts)}
					</section>
				)}
				{brands.map((brand, index) => (
					<section key={brand.id} className='mb-6'>
						<div className='mb-4 flex items-baseline gap-2.5 rounded-lg bg-ca-panel-inverse px-3.5 py-2.5 text-white'>
							<h2 className='text-lg font-bold text-white'>{brand.name}</h2>
							{/* The last brand may continue on the next page, so its count isn't known yet. */}
							{!(hasNextPage && index === brands.length - 1) && (
								<span className='text-sm text-white/80'>{brand.products.length} ta mahsulot</span>
							)}
						</div>
						{renderCards(brand.products)}
					</section>
				))}
			</div>

			<div ref={endRef} className='py-6 text-center text-sm'>
				{isLoading || isFetchingNextPage ? (
					'Yuklanmoqda...'
				) : isError ? (
					<div className='flex flex-col items-center gap-3 text-ca-red'>
						<span>
							<FaExclamationTriangle className='mr-1.5 inline' /> {getApiErrorMessage(error, 'Xatolik yuz berdi')}
						</span>
						{isFetchNextPageError && (
							<Button type='button' variant='white' onClick={() => fetchNextPage()}>
								Qayta urinish
							</Button>
						)}
					</div>
				) : (
					brands.length === 0 && promoProducts.length === 0 && !isFetching && 'Mahsulot topilmadi.'
				)}
			</div>

			{product && (
				<CatalogProductModal
					open
					setOpen={(open) => !open && setProduct(null)}
					product={product}
					clientId={clientId}
					cartCounts={cartCounts}
				/>
			)}

			{galleryProduct && <ProductGallery product={galleryProduct} onClose={() => setGalleryProduct(null)} />}

			{promoProduct?.promo && (
				<CatalogPromoModal
					productName={promoProduct.name}
					brandName={promoProduct.brandName}
					promo={promoProduct.promo}
					onClose={() => setPromoProduct(null)}
				/>
			)}

			{checkout === 'cart' && (
				<CatalogCartModal
					open
					setOpen={(open) => !open && setCheckout(null)}
					clientId={clientId}
					clientName={selectedClient?.fio}
					items={cartItems}
					isLoading={isCartLoading}
					totalCount={cartTotalCount}
					totalSum={cartTotalSum}
					belowPriceIds={belowPriceIds}
					onConfirm={() => setCheckout('sale')}
				/>
			)}

			{checkout === 'sale' && companyId && clientId !== null && (
				<ConfirmSaleModal
					open
					setOpen={(open) => !open && setCheckout('cart')}
					companyId={companyId}
					clientId={clientId}
					cartCount={cartTotalCount}
					allSummDollar={cartTotalSum}
					onConfirmed={handleSaleConfirmed}
					onBelowWorkerPrice={setBelowPriceIds}
					cancelLabel='Savatga qaytish'
				/>
			)}

			{blockedClient && (
				<BlockedClientModal
					open
					setOpen={(open) => !open && setBlockedClient(null)}
					client={blockedClient}
				/>
			)}
		</>
	);
}
