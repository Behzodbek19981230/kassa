import { useState } from 'react';
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import { Badge, Button, Combobox, Panel, Table, TableBody, TableHeader, TableRow, useNotification } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { formatNumber } from '@/lib/number';
import { usePermissions } from '@/lib/permissions';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import ExportButtons from '@/pages/Logistics/components/ExportButtons';
import { FilterCombobox, SearchInput } from '@/pages/Logistics/components/FilterFields';
import ProductFormModal from '@/pages/Logistics/components/ProductFormModal';
import { ConfirmModal, Filter, Filters, Pager, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import { useDeleteLogisticsProductMutation, useLogisticsProductListQuery } from '@/services/logistics/logistics.queries';
import type { LogisticsProduct } from '@/services/logistics/logistics.types';

const LINKED_OPTIONS = [
	{ value: 'true', label: "Bog'langan" },
	{ value: 'false', label: "Bog'lanmagan" },
];

type Action = { kind: 'create' } | { kind: 'edit' | 'delete'; product: LogisticsProduct };

/** "Logistika tovarlar": the consignors' own codes, their sizes and the product of ours each one is. */
export default function LogisticsProductsPage() {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const { canEditLogisticsProducts } = usePermissions();
	const canEdit = canEditLogisticsProducts && canWrite;
	const list = useListParams();
	const consignor = list.get('consignor');
	const linked = list.get('linked');
	const search = list.get('search');
	const [action, setAction] = useState<Action | null>(null);
	const deleteMutation = useDeleteLogisticsProductMutation();

	const filters = {
		consignor: toId(consignor),
		linked: linked ? linked === 'true' : undefined,
		search: search || undefined,
	};
	const query = useLogisticsProductListQuery({ ...filters, page: list.page, limit: list.limit });
	const rows = query.data?.results ?? [];

	return (
		<Panel
			title='Logistika tovarlar'
			actions={
				<div className='flex flex-wrap justify-end gap-2'>
					<ExportButtons path='product' params={filters} name='logistika-tovarlar' />
					{canEdit && (
						<Button type='button' variant='danger' size='sm' onClick={() => setAction({ kind: 'create' })}>
							<FaPlus className='mr-1.5' /> Tovar qo'shish
						</Button>
					)}
				</div>
			}
		>
			<Filters>
				<Filter label="Jo'natuvchi">
					<FilterCombobox source='consignor' value={consignor} onChange={(value) => list.set({ consignor: value })} />
				</Filter>
				<Filter label='Bizdagi tovar'>
					<Combobox
						value={linked}
						onChange={(value) => list.set({ linked: value })}
						options={LINKED_OPTIONS}
						placeholder='Barchasi'
						className={FILTER_FIELD_CLASS}
						clearable
					/>
				</Filter>
				<Filter label='Tovar kodi'>
					<SearchInput label='Tovar kodi' value={search} onChange={(value) => list.set({ search: value })} />
				</Filter>
			</Filters>

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Tovar kodi</Th>
							<Th>Jo'natuvchi</Th>
							<Th>Turi</Th>
							<Th num>1 karobkada</Th>
							<Th num>Eni, m</Th>
							<Th num>Bo'yi, m</Th>
							<Th num>Balandligi, m</Th>
							<Th num>Hajmi, m³</Th>
							<Th num>Kg</Th>
							<Th>Bizdagi tovar</Th>
							{canEdit && <Th className='w-px'>Amal</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={canEdit ? 11 : 10} />
						{rows.map((product) => (
							<TableRow key={product.id}>
								<Td strong>{codeLabel(product)}</Td>
								<Td>{product.consignor_name}</Td>
								<Td>{product.type_name || '—'}</Td>
								<Td num>{product.type_count ? formatNumber(product.type_count) : '—'}</Td>
								<Td num>{formatNumber(Number(product.width))}</Td>
								<Td num>{formatNumber(Number(product.length))}</Td>
								<Td num>{formatNumber(Number(product.height))}</Td>
								<Td num>{formatNumber(product.volume_m3, 4)}</Td>
								<Td num>{formatNumber(Number(product.weight_kg))}</Td>
								<Td>{product.warehouse_name || <Badge variant='danger'>Bog'lanmagan</Badge>}</Td>
								{canEdit && (
									<Td>
										<div className='flex gap-1.5'>
											<Button
												type='button'
												variant='warning'
												size='icon'
												title='Tahrirlash'
												aria-label={`${codeLabel(product)}: tahrirlash`}
												onClick={() => setAction({ kind: 'edit', product })}
											>
												<FaPen />
											</Button>
											{!product.is_used && (
												<Button
													type='button'
													variant='danger'
													size='icon'
													title="O'chirish"
													aria-label={`${codeLabel(product)}: o'chirish`}
													onClick={() => {
														deleteMutation.reset();
														setAction({ kind: 'delete', product });
													}}
												>
													<FaTrash />
												</Button>
											)}
										</div>
									</Td>
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager meta={query.data?.pagination} page={list.page} limit={list.limit} onPage={list.setPage} onLimit={list.setLimit} />

			{action?.kind === 'create' && <ProductFormModal onClose={() => setAction(null)} />}
			{action?.kind === 'edit' && <ProductFormModal product={action.product} onClose={() => setAction(null)} />}
			{action?.kind === 'delete' && (
				<ConfirmModal
					title="Tovarni o'chirish"
					confirmLabel="O'chirish"
					loading={deleteMutation.isPending}
					error={deleteMutation.error}
					onClose={() => setAction(null)}
					onConfirm={() =>
						deleteMutation.mutate(action.product.id, {
							onSuccess: () => {
								notify({ title: "Tovar o'chirildi" });
								setAction(null);
							},
						})
					}
				>
					{action.product.code} tovarini o'chirmoqchimisiz?
				</ConfirmModal>
			)}
		</Panel>
	);
}
