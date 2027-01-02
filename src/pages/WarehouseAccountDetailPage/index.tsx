import { discountRows } from '@/lib/discount';
import { Fragment, useState } from 'react';
import { FaArrowLeft, FaDownload, FaExclamationTriangle } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, useNotification } from '@/components/ui';
import ColumnVisibilityMenu from '@/components/ColumnVisibilityMenu';
import { loadBlobIntoTab, openPendingTab } from '@/lib/blob';
import { formatNumber } from '@/lib/number';
import { type ColumnVisibilityDef, useColumnVisibility } from '@/lib/useColumnVisibility';
import { useSkladViewQuery } from '@/services/sklad/sklad.queries';
import { skladService } from '@/services/sklad/sklad.service';
import { getApiErrorMessageAsync } from '@/lib/errors';

const COLUMNS: ColumnVisibilityDef[] = [
	{ id: 'index', label: '#', hideable: false },
	{ id: 'brand', label: 'Model' },
	{ id: 'category', label: 'Nomi' },
	{ id: 'size', label: "O'lchami" },
	{ id: 'type', label: 'Tip' },
	{ id: 'count', label: 'Soni' },
	{ id: 'price', label: 'Narxi ($)' },
];

/** Columns the "Jami:" label of the total rows spans. */
const LABEL_COLUMNS = ['index', 'brand', 'category', 'size', 'type'];

export default function WarehouseAccountDetailPage() {
	const navigate = useNavigate();
	const { id } = useParams();
	const skladId = id ? Number(id) : undefined;

	const { data, isLoading, isError } = useSkladViewQuery(skladId);
	const { notify } = useNotification();
	const cols = useColumnVisibility('warehouse-account-detail', COLUMNS);
	const labelSpan = LABEL_COLUMNS.filter((c) => cols.isVisible(c)).length;

	const [isPrinting, setIsPrinting] = useState(false);

	async function printForClient() {
		if (!skladId) return;
		const tab = openPendingTab();
		setIsPrinting(true);
		try {
			const blob = await skladService.printView(skladId);
			loadBlobIntoTab(blob, tab);
		} catch (err) {
			tab?.close();
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "PDF yuklab bo'lmadi") });
		} finally {
			setIsPrinting(false);
		}
	}

	if (isLoading) {
		return <div className='p-5 text-center text-ca-text'>Yuklanmoqda...</div>;
	}

	if (isError || !data) {
		return (
			<div className='flex items-center justify-center gap-2 p-5 text-ca-red'>
				<FaExclamationTriangle /> Sklad topilmadi
			</div>
		);
	}

	const { sklad, report, products } = data;

	return (
		<>
			<div className='mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] bg-ca-theme px-4 py-3 text-white'>
				<h4 className='text-sm font-normal'>
					{sklad.cr_date_label} sanadagi <span className='font-semibold'>{sklad.consignor_name}</span>dan import
					qilingan tovarlar tarixi
				</h4>
				<div className='flex flex-wrap items-center gap-2'>
					<Button type='button' variant='info' size='sm' onClick={() => navigate(-1)}>
						<FaArrowLeft className='mr-1.5' /> Orqaga qaytish
					</Button>
					<Button type='button' variant='warning' size='sm' disabled={isPrinting} onClick={printForClient}>
						<FaDownload className='mr-1.5' /> {isPrinting ? 'Yuklanmoqda...' : 'Chop qilish Mijoz uchun'}
					</Button>
				</div>
			</div>

			<div className='mb-5 rounded-[3px] bg-ca-silver-light p-5 shadow-sm'>
				<h4 className='mb-4 text-sm font-semibold text-ca-heading'>Hisobot</h4>

				<div className='divide-y divide-ca-border text-xs'>
					<div className='flex items-center justify-between py-2.5'>
						<span className='font-semibold text-ca-orange'>Dollar kursi:</span>
						<span className='font-bold text-ca-orange'>{formatNumber(report.exchange_rate)}</span>
					</div>
					<div className='flex items-center justify-between py-2.5'>
						<span className='font-semibold text-ca-orange'>Jami to'lanadigan summa ($):</span>
						<span className='font-bold text-ca-orange'>{formatNumber(report.given_sum_dollar, 2)} $</span>
					</div>
					<div className='flex items-center justify-between py-2.5'>
						<span className='font-semibold text-ca-orange'>To'langan summa ($):</span>
						<span className='font-bold text-ca-orange'>{formatNumber(report.sum_dollar, 2)} $</span>
					</div>
					{discountRows(report).map(([label, text]) => (
						<div key={label} className='flex items-center justify-between py-2.5'>
							<span className='font-semibold text-ca-orange'>{label}:</span>
							<span className='font-bold text-ca-orange'>{text}</span>
						</div>
					))}
					<div className='flex items-center justify-between py-2.5'>
						<span className='font-semibold text-ca-red'>Qolgan umumiy qarzim ($):</span>
						<span className='font-bold text-ca-red'>{formatNumber(report.my_total_debt, 2)} $</span>
					</div>
				</div>
			</div>

			<ColumnVisibilityMenu state={cols} />

			<div className='overflow-x-auto rounded-[3px] bg-ca-silver-light shadow-sm'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className='bg-ca-theme text-white'>#</TableHead>
							{cols.isVisible('brand') && <TableHead className='bg-ca-theme text-white'>Model</TableHead>}
							{cols.isVisible('category') && <TableHead className='bg-ca-theme text-white'>Nomi</TableHead>}
							{cols.isVisible('size') && <TableHead className='bg-ca-theme text-white'>O'lchami</TableHead>}
							{cols.isVisible('type') && <TableHead className='bg-ca-theme text-white'>Tip</TableHead>}
							{cols.isVisible('count') && <TableHead className='bg-ca-theme text-white'>Soni</TableHead>}
							{cols.isVisible('price') && <TableHead className='bg-ca-theme text-white'>Narxi ($)</TableHead>}
						</TableRow>
					</TableHeader>
					<TableBody>
						{products.groups.length === 0 ? (
							<TableRow>
								<TableCell colSpan={cols.visibleCount} className='text-center text-ca-text'>
									Mahsulotlar topilmadi
								</TableCell>
							</TableRow>
						) : (
							products.groups.map((group) => (
								<Fragment key={group.brand.id}>
									<TableRow>
										<TableCell colSpan={cols.visibleCount} className='bg-ca-aqua/15 font-semibold text-ca-aqua'>
											{group.brand.name}
										</TableCell>
									</TableRow>
									{group.items.map((item, index) => (
										<TableRow key={item.id}>
											<TableCell>{index + 1}</TableCell>
											{cols.isVisible('brand') && <TableCell>{item.brand_name}</TableCell>}
											{cols.isVisible('category') && <TableCell>{item.product_category_name}</TableCell>}
											{cols.isVisible('size') && <TableCell>{item.size}</TableCell>}
											{cols.isVisible('type') && <TableCell>{item.type_name || '-'}</TableCell>}
											{cols.isVisible('count') && <TableCell>{item.count}</TableCell>}
											{cols.isVisible('price') && <TableCell>{formatNumber(item.price)}</TableCell>}
										</TableRow>
									))}
									<TableRow className='bg-ca-silver'>
										<TableCell colSpan={labelSpan} className='font-semibold text-ca-heading'>
											Jami:
										</TableCell>
										{cols.isVisible('count') && <TableCell className='font-semibold text-ca-heading'>{group.totals.count}</TableCell>}
										{cols.isVisible('price') && (
											<TableCell className='font-semibold text-ca-heading'>
												{formatNumber(group.totals.price)}
											</TableCell>
										)}
									</TableRow>
								</Fragment>
							))
						)}
						<TableRow className='bg-ca-heading dark:bg-ca-header'>
							<TableCell className='bg-ca-heading dark:bg-ca-header text-white' colSpan={labelSpan}>
								Jami:
							</TableCell>
							{cols.isVisible('count') && <TableCell className='bg-ca-heading dark:bg-ca-header font-semibold text-white'>{products.totals.count}</TableCell>}
							{cols.isVisible('price') && (
								<TableCell className='bg-ca-heading dark:bg-ca-header font-semibold text-white'>
									{formatNumber(products.totals.price)}
								</TableCell>
							)}
						</TableRow>
					</TableBody>
				</Table>
			</div>
		</>
	);
}
