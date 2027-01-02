import { useRef, useState } from 'react';
import { FaFileExcel } from 'react-icons/fa';
import { Button, Combobox, Input, useNotification } from '@/components/ui';
import { getApiErrorMessage, UserFacingError } from '@/lib/errors';
import { codeLabel } from '@/pages/Logistics/codeLabel';
import { ConfirmModal } from '@/pages/Logistics/components/shared';
import { loadProductTypeOptions } from '@/pages/Logistics/options';
import { type PackingList, type PackingRow, parsePackingList, readSheet } from '@/pages/Logistics/CargoFormPage/excel';
import { useSaveLogisticsProductMutation } from '@/services/logistics/logistics.queries';
import type { LogisticsProduct } from '@/services/logistics/logistics.types';

export interface ImportedCargo {
	items: (Pick<PackingRow, 'code' | 'quantity' | 'pack' | 'piece'> & { product: number })[];
	/** From the file's name. */
	date?: string;
}

interface ExcelImportProps {
	consignor?: number;
	/** Every product of the consignor; missing until loaded. */
	products?: LogisticsProduct[];
	onImported: (cargo: ImportedCargo) => void;
}

const SIZES = ['width', 'length', 'height', 'weight_kg'] as const;

/** Codes differ only by letter case for the backend too. */
const codeKey = (code: string) => code.trim().toLowerCase();

const sizeText = (size: Pick<PackingRow, (typeof SIZES)[number]>) =>
	`${[size.width, size.length, size.height].map(Number).join(' × ')} m, ${Number(size.weight_kg)} kg`;

/** "Exceldan yuklash": fills the cargo's rows from the factory's packing list; codes we don't have yet can be added. */
export default function ExcelImport({ consignor, products, onImported }: ExcelImportProps) {
	const { notify } = useNotification();
	const input = useRef<HTMLInputElement>(null);
	const saveProduct = useSaveLogisticsProductMutation();
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<unknown>(null);
	/** Waiting for the user to look at the new codes and the differences. */
	const [pending, setPending] = useState<(PackingList & { date?: string }) | null>(null);
	/** Ids by code: the consignor's products and the ones added from this file. */
	const [ids, setIds] = useState<Record<string, number>>({});

	/** What the file doesn't say about a new code: its type and size. */
	const [details, setDetails] = useState<Record<string, { type: string; size: string }>>({});

	const productsByCode = new Map<string, LogisticsProduct[]>();
	for (const product of products ?? []) {
		const key = codeKey(product.code);
		productsByCode.set(key, [...(productsByCode.get(key) ?? []), product]);
	}
	const unknown = pending
		? [...new Map(pending.items.map((item) => [codeKey(item.code), item])).values()].filter(
				(item) => ids[codeKey(item.code)] === undefined,
			)
		: [];
	/** A code we have under several types or sizes: the user says which one. */
	const severalItems = pending
		? [...new Map(pending.items.map((item) => [codeKey(item.code), item])).values()].filter(
				(item) => (productsByCode.get(codeKey(item.code))?.length ?? 0) > 1,
			)
		: [];
	const newItems = unknown.filter((item) => !productsByCode.has(codeKey(item.code)));
	const detailsOf = (key: string) => details[key] ?? { type: '', size: '' };
	const setDetail = (key: string, patch: Partial<{ type: string; size: string }>) =>
		setDetails((prev) => ({ ...prev, [key]: { ...(prev[key] ?? { type: '', size: '' }), ...patch } }));

	function finish({ items, date }: PackingList & { date?: string }, productIds: Record<string, number>) {
		onImported({
			items: items.map(({ code, quantity, pack, piece }) => ({ code, quantity, pack, piece, product: productIds[codeKey(code)] })),
			date,
		});
		notify({ title: `Exceldan ${items.length} ta tovar yuklandi` });
		setPending(null);
	}

	async function handleFile(file: File) {
		if (!products) return;
		setLoading(true);
		try {
			const list = parsePackingList(await readSheet(file));
			const byCode = new Map(
				[...productsByCode].flatMap(([code, same]) => (same.length === 1 ? [[code, same[0]] as const] : [])),
			);
			const productIds = Object.fromEntries([...byCode].map(([code, product]) => [code, product.id]));
			const resized = list.items.flatMap((item) => {
				const product = byCode.get(codeKey(item.code));
				if (!product || SIZES.every((key) => Number(product[key]) === Number(item[key]))) return [];
				return [`${item.code}: Excelda ${sizeText(item)}, tovarda ${sizeText(product)}. Hisob tovardagisi bo'yicha`];
			});
			const result = {
				items: list.items,
				warnings: [...list.warnings, ...resized],
				date: /\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/.exec(file.name)?.[0],
			};
			setIds(productIds);
			setDetails({});
			setError(null);
			if (result.warnings.length === 0 && result.items.every((item) => byCode.has(codeKey(item.code)))) finish(result, productIds);
			else setPending(result);
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Excel faylni o'qib bo'lmadi") });
		} finally {
			setLoading(false);
		}
	}

	async function handleConfirm() {
		if (!pending || !consignor) return;
		const unchosen = severalItems.find((item) => ids[codeKey(item.code)] === undefined);
		if (unchosen) return setError(new UserFacingError(`${unchosen.code}: qaysi tovar ekanini tanlang`));
		const missing = newItems.find((item) => {
			const { type, size } = detailsOf(codeKey(item.code));
			return !type || !size.trim();
		});
		if (missing) return setError(new UserFacingError(`${missing.code}: turi va o'lchamini kiriting`));
		setLoading(true);
		setError(null);
		// Kept after a failure, so trying again doesn't add the same code twice.
		const productIds = { ...ids };
		try {
			for (const item of newItems) {
				const saved = await saveProduct.mutateAsync({
					payload: {
						consignor,
						code: item.code,
						type: Number(detailsOf(codeKey(item.code)).type),
						size: detailsOf(codeKey(item.code)).size.trim(),
						type_count: Number(item.pack) || null,
						width: item.width,
						length: item.length,
						height: item.height,
						weight_kg: item.weight_kg,
						warehouse: null,
					},
				});
				productIds[codeKey(item.code)] = saved.id;
			}
			finish(pending, productIds);
		} catch (err) {
			setError(err);
		} finally {
			setIds(productIds);
			setLoading(false);
		}
	}

	return (
		<>
			<input
				ref={input}
				type='file'
				accept='.xlsx'
				className='hidden'
				aria-label='Excel fayl'
				onChange={(e) => {
					const file = e.target.files?.[0];
					// Lets the same file be picked again.
					e.target.value = '';
					if (file) void handleFile(file);
				}}
			/>
			<Button
				type='button'
				variant='excel'
				size='sm'
				disabled={!consignor || !products}
				loading={loading && !pending}
				title={consignor ? undefined : "Avval jo'natuvchini tanlang"}
				onClick={() => input.current?.click()}
			>
				<FaFileExcel className='mr-1.5' /> Exceldan yuklash
			</Button>

			{pending && (
				<ConfirmModal
					title='Exceldan yuklash'
					confirmLabel={newItems.length > 0 ? "Qo'shish va yuklash" : 'Yuklash'}
					variant='success'
					loading={loading}
					error={error}
					onConfirm={handleConfirm}
					onClose={() => !loading && setPending(null)}
				>
					<div className='max-h-[50vh] space-y-3 overflow-y-auto text-xs'>
						<p>{pending.items.length} ta tovar o'qildi. Formadagi hozirgi qatorlar o'rniga yoziladi.</p>
						{newItems.length > 0 && (
							<div>
								<b className='text-ca-heading'>{newItems.length} ta yangi kod Logistika tovarlarga qo'shiladi:</b>
								<ul className='mt-1 list-disc pl-5'>
									{newItems.map((item) => {
										const key = codeKey(item.code);
										return (
											<li key={key}>
												{item.code}: {sizeText(item)}
												<div className='my-1 grid grid-cols-2 gap-2'>
													<Combobox
														value={detailsOf(key).type}
														onChange={(type) => setDetail(key, { type })}
														loadOptions={loadProductTypeOptions}
														placeholder='Turi'
													/>
													<Input
														aria-label={`${item.code}: o'lchami`}
														placeholder="O'lchami (12.00, 28 sm)"
														maxLength={255}
														value={detailsOf(key).size}
														onChange={(e) => setDetail(key, { size: e.target.value })}
													/>
												</div>
											</li>
										);
									})}
								</ul>
							</div>
						)}
						{severalItems.length > 0 && (
							<div>
								<b className='text-ca-heading'>Bu kodlar bir nechta turi yoki o'lchamda bor, qaysi biri?</b>
								<ul className='mt-1 space-y-1'>
									{severalItems.map((item) => {
										const key = codeKey(item.code);
										return (
											<li key={key}>
												{item.code}
												<Combobox
													value={ids[key] ? String(ids[key]) : ''}
													onChange={(id) => id && setIds((prev) => ({ ...prev, [key]: Number(id) }))}
													options={(productsByCode.get(key) ?? []).map((product) => ({
														value: String(product.id),
														label: codeLabel(product),
													}))}
													placeholder='Tanlang'
												/>
											</li>
										);
									})}
								</ul>
							</div>
						)}
						{pending.warnings.length > 0 && (
							<div>
								<b className='text-ca-red'>Tekshiring:</b>
								<ul className='mt-1 list-disc pl-5'>
									{pending.warnings.map((warning) => (
										<li key={warning}>{warning}</li>
									))}
								</ul>
							</div>
						)}
					</div>
				</ConfirmModal>
			)}
		</>
	);
}
