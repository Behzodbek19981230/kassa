import { useState } from 'react';
import { FaChevronDown, FaPen, FaPlus, FaTrash, FaUndo, FaWarehouse } from 'react-icons/fa';
import {
	Badge,
	Button,
	Combobox,
	Panel,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import type { ButtonProps } from '@/components/ui/Button';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { FilterCombobox, SearchInput } from '@/pages/Logistics/components/FilterFields';
import { ConfirmModal, Filter, Filters, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import FirmFormModal from '@/pages/Logistics/FirmsPage/FirmFormModal';
import WarehouseFormModal from '@/pages/Logistics/FirmsPage/WarehouseFormModal';
import { FILTER_FIELD_CLASS } from '@/pages/Logistics/options';
import { toId, useListParams } from '@/pages/Logistics/useListParams';
import {
	useDeleteLogisticsCompanyMutation,
	useLogisticsCompanyListQuery,
	useUpdateLogisticsCompanyMutation,
} from '@/services/logistics-company/logistics-company.queries';
import type { LogisticsCompany } from '@/services/logistics-company/logistics-company.types';
import {
	useDeleteLogisticsWarehouseMutation,
	useLogisticsWarehouseListQuery,
	useUpdateLogisticsWarehouseMutation,
} from '@/services/logistics-warehouse/logistics-warehouse.queries';
import type { LogisticsWarehouse } from '@/services/logistics-warehouse/logistics-warehouse.types';

/** The backend's largest page: the warehouses are grouped under their companies here, so both lists are loaded whole. */
const ALL = 1000;
const COLUMN_COUNT = 8;
const DELETED = 'deleted';
const STATUS_OPTIONS = [
	{ value: 'active', label: 'Faol' },
	{ value: DELETED, label: "O'chirilgan" },
];

type Action =
	| { kind: 'firm'; firm?: LogisticsCompany }
	| { kind: 'warehouse'; firm: LogisticsCompany; warehouse?: LogisticsWarehouse }
	| { kind: 'delete-firm'; firm: LogisticsCompany }
	| { kind: 'delete-warehouse'; warehouse: LogisticsWarehouse };

const isActive = (item: { is_active?: boolean }) => item.is_active !== false;

function IconButton({ label, ...props }: { label: string } & ButtonProps) {
	return <Button type='button' size='icon' title={label} aria-label={label} {...props} />;
}

function StatusBadge({ active }: { active: boolean }) {
	return <Badge variant={active ? 'success' : 'default'}>{active ? 'Faol' : "O'chirilgan"}</Badge>;
}

/** "Logistika firmalar": logistics, transport and customs companies in one list, each with its warehouses. */
export default function LogisticsFirmsPage() {
	const { notify } = useNotification();
	const { canWrite } = useCurrentCompany();
	const permissions = usePermissions();
	const canEditFirms = canWrite && permissions.canEditLogisticsCompanies;
	const canEditWarehouses = canWrite && permissions.canEditLogisticsWarehouses;
	const showActions = canEditFirms || canEditWarehouses;

	const list = useListParams();
	const country = list.get('country');
	const search = list.get('search');
	const showDeleted = list.get('status') === DELETED;
	const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());
	const [action, setAction] = useState<Action | null>(null);

	// The deleted view also lists active companies with a deleted warehouse; otherwise it couldn't be brought back.
	const params = { is_active: showDeleted ? undefined : true, limit: ALL };
	const firmsQuery = useLogisticsCompanyListQuery(params);
	const warehousesQuery = useLogisticsWarehouseListQuery(params);
	const deleteFirm = useDeleteLogisticsCompanyMutation();
	const deleteWarehouse = useDeleteLogisticsWarehouseMutation();
	const updateFirm = useUpdateLogisticsCompanyMutation();
	const updateWarehouse = useUpdateLogisticsWarehouseMutation();

	const firms = firmsQuery.data?.results ?? [];
	const warehousesByFirm = new Map<number, LogisticsWarehouse[]>();
	for (const warehouse of warehousesQuery.data?.results ?? []) {
		if (!warehouse.logistics_company) continue;
		const group = warehousesByFirm.get(warehouse.logistics_company);
		if (group) group.push(warehouse);
		else warehousesByFirm.set(warehouse.logistics_company, [warehouse]);
	}
	const warehousesOf = (firm: LogisticsCompany) => warehousesByFirm.get(firm.id) ?? [];

	// The backend's search doesn't look at a company's warehouses, so the loaded lists are searched here.
	const term = search.trim().toLowerCase();
	const countryId = toId(country);
	const shown = firms.filter((firm) => {
		const warehouses = warehousesOf(firm);
		if (showDeleted && isActive(firm) && warehouses.every(isActive)) return false;
		if (countryId && firm.country !== countryId) return false;
		if (!term) return true;
		return [firm.name, firm.contact_person, firm.phone, ...warehouses.flatMap((w) => [w.name, w.phone])]
			.filter(Boolean)
			.join('\n')
			.toLowerCase()
			.includes(term);
	});

	const setOpen = (id: number, open: boolean) =>
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (open) next.delete(id);
			else next.add(id);
			return next;
		});

	const restoreHandlers = {
		onSuccess: () => notify({ title: 'Qaytarildi' }),
		onError: (err: unknown) => notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Qaytarib bo'lmadi") }),
	};

	function startDelete(next: Action) {
		deleteFirm.reset();
		deleteWarehouse.reset();
		setAction(next);
	}

	function finishDelete() {
		notify({ title: "O'chirildi" });
		setAction(null);
	}

	const deletedWarehouses = action?.kind === 'delete-firm' ? warehousesOf(action.firm).filter(isActive) : [];

	return (
		<Panel
			title='Logistika firmalar'
			actions={
				canEditFirms && (
					<Button type='button' variant='danger' size='sm' onClick={() => setAction({ kind: 'firm' })}>
						<FaPlus className='mr-1.5' /> Firma qo'shish
					</Button>
				)
			}
		>
			<Filters>
				<Filter label='Davlat'>
					<FilterCombobox source='country' value={country} onChange={(value) => list.set({ country: value })} />
				</Filter>
				<Filter label='Holati'>
					<Combobox
						value={showDeleted ? DELETED : 'active'}
						onChange={(value) => list.set({ status: value === DELETED ? DELETED : '' })}
						options={STATUS_OPTIONS}
						className={FILTER_FIELD_CLASS}
					/>
				</Filter>
				<Filter label="Firma, sklad, mas'ul yoki telefon">
					<SearchInput
						label="Firma, sklad, mas'ul yoki telefon"
						value={search}
						onChange={(value) => list.set({ search: value })}
					/>
				</Filter>
			</Filters>

			{warehousesQuery.isError && (
				<p role='alert' className='mb-3 text-xs text-ca-red'>
					Skladlar: {getApiErrorMessage(warehousesQuery.error, "yuklab bo'lmadi")}
				</p>
			)}

			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Firma va skladlari</Th>
							<Th>Davlat</Th>
							<Th>Mas'ul shaxs</Th>
							<Th>Telefon</Th>
							<Th>Manzil</Th>
							<Th>Invoys raqami</Th>
							<Th>Holati</Th>
							{showActions && <Th className='w-px'>Amal</Th>}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={firmsQuery} count={shown.length} colSpan={showActions ? COLUMN_COUNT : COLUMN_COUNT - 1} />
						{shown.flatMap((firm) => {
							const warehouses = warehousesOf(firm);
							// While searching, everything found is open.
							const isOpen = term !== '' || !collapsed.has(firm.id);
							const firmIsActive = isActive(firm);
							return [
								<TableRow key={`firm-${firm.id}`} className='[&>td]:bg-ca-muted [&>td]:font-semibold [&>td]:text-ca-heading'>
									<Td className='whitespace-nowrap'>
										<span className='flex items-center gap-1.5'>
											{warehouses.length > 0 ? (
												<IconButton
													variant='ghost'
													label={`${isOpen ? 'Skladlarini yopish' : 'Skladlarini ochish'}: ${firm.name}`}
													aria-expanded={isOpen}
													disabled={term !== ''}
													onClick={() => setOpen(firm.id, !isOpen)}
												>
													<FaChevronDown className={cn('transition-transform', !isOpen && '-rotate-90')} />
												</IconButton>
											) : (
												<span className='w-9 lg:w-7' />
											)}
											{firm.name}
											{!isOpen && warehouses.length > 0 && (
												<span className='font-normal text-ca-text'>{warehouses.length} ta sklad</span>
											)}
										</span>
									</Td>
									<Td>{firm.country_detail?.name}</Td>
									<Td>{firm.contact_person}</Td>
									<Td className='whitespace-nowrap'>{firm.phone}</Td>
									<Td>{firm.address}</Td>
									<Td>{firm.invoice_number}</Td>
									<Td>
										<StatusBadge active={firmIsActive} />
									</Td>
									{showActions && (
										<Td>
											<div className='flex gap-1.5'>
												{firmIsActive && canEditFirms && (
													<IconButton
														variant='warning'
														label={`Firmani tahrirlash: ${firm.name}`}
														onClick={() => setAction({ kind: 'firm', firm })}
													>
														<FaPen />
													</IconButton>
												)}
												{firmIsActive && canEditWarehouses && (
													<IconButton
														variant='primary'
														label={`Sklad qo'shish: ${firm.name}`}
														onClick={() => setAction({ kind: 'warehouse', firm })}
													>
														<FaWarehouse />
													</IconButton>
												)}
												{firmIsActive && canEditFirms && (
													<IconButton
														variant='danger'
														label={`Firmani o'chirish: ${firm.name}`}
														onClick={() => startDelete({ kind: 'delete-firm', firm })}
													>
														<FaTrash />
													</IconButton>
												)}
												{!firmIsActive && canEditFirms && (
													<IconButton
														variant='success'
														label={`Firmani qaytarish: ${firm.name}`}
														disabled={updateFirm.isPending}
														onClick={() =>
															updateFirm.mutate({ id: firm.id, payload: { is_active: true } }, restoreHandlers)
														}
													>
														<FaUndo />
													</IconButton>
												)}
											</div>
										</Td>
									)}
								</TableRow>,
								...(isOpen ? warehouses : []).map((warehouse) => (
									<TableRow key={`warehouse-${warehouse.id}`}>
										<Td className='pl-12'>{warehouse.name}</Td>
										<Td>{warehouse.country_detail?.name}</Td>
										<Td />
										<Td className='whitespace-nowrap'>{warehouse.phone}</Td>
										<Td>{warehouse.address}</Td>
										<Td />
										<Td>
											<StatusBadge active={isActive(warehouse)} />
										</Td>
										{showActions && (
											<Td>
												<div className='flex gap-1.5'>
													{canEditWarehouses && isActive(warehouse) && (
														<>
															<IconButton
																variant='warning'
																label={`Skladni tahrirlash: ${warehouse.name}`}
																onClick={() => setAction({ kind: 'warehouse', firm, warehouse })}
															>
																<FaPen />
															</IconButton>
															<IconButton
																variant='danger'
																label={`Skladni o'chirish: ${warehouse.name}`}
																onClick={() => startDelete({ kind: 'delete-warehouse', warehouse })}
															>
																<FaTrash />
															</IconButton>
														</>
													)}
													{/* A deleted company comes back first, its warehouses after it. */}
													{canEditWarehouses && !isActive(warehouse) && firmIsActive && (
														<IconButton
															variant='success'
															label={`Skladni qaytarish: ${warehouse.name}`}
															disabled={updateWarehouse.isPending}
															onClick={() =>
																updateWarehouse.mutate(
																	{ id: warehouse.id, payload: { is_active: true } },
																	restoreHandlers,
																)
															}
														>
															<FaUndo />
														</IconButton>
													)}
												</div>
											</Td>
										)}
									</TableRow>
								)),
							];
						})}
					</TableBody>
				</Table>
			</div>

			{action?.kind === 'firm' && (
				<FirmFormModal firm={action.firm} firms={firms} onClose={() => setAction(null)} />
			)}
			{action?.kind === 'warehouse' && (
				<WarehouseFormModal
					firm={action.firm}
					warehouse={action.warehouse}
					onSaved={() => setOpen(action.firm.id, true)}
					onClose={() => setAction(null)}
				/>
			)}
			{action?.kind === 'delete-firm' && (
				<ConfirmModal
					title={`Firmani o'chirish: ${action.firm.name}`}
					confirmLabel="O'chirish"
					loading={deleteFirm.isPending}
					error={deleteFirm.error}
					onClose={() => setAction(null)}
					onConfirm={() => deleteFirm.mutate(action.firm.id, { onSuccess: finishDelete })}
				>
					Firma faqat hisob-kitobi 0 bo'lsa o'chadi.
					{deletedWarehouses.length > 0 && ` Skladlari ham o'chadi: ${deletedWarehouses.map((w) => w.name).join(', ')}.`} Eski
					yuk va to'lovlar tarixda qoladi.
				</ConfirmModal>
			)}
			{action?.kind === 'delete-warehouse' && (
				<ConfirmModal
					title={`Skladni o'chirish: ${action.warehouse.name}`}
					confirmLabel="O'chirish"
					loading={deleteWarehouse.isPending}
					error={deleteWarehouse.error}
					onClose={() => setAction(null)}
					onConfirm={() => deleteWarehouse.mutate(action.warehouse.id, { onSuccess: finishDelete })}
				>
					Sklad faqat qoldig'i 0 bo'lsa o'chadi. Eski yuklar tarixda qoladi.
				</ConfirmModal>
			)}
		</Panel>
	);
}
