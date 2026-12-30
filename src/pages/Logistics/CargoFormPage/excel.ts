import { UserFacingError } from '@/lib/errors';

/** The factory's packing list: one row per code, columns found by their Chinese headers. */
const HEADERS = {
	code: ['客人货号', '工厂型号'],
	pack: ['包装率', '装箱数量'],
	length: ['长'],
	width: ['宽'],
	height: ['高'],
	quantity: ['件数'],
	weight: ['单件重量'],
	piece: ['单价'],
	total: ['总计金额'],
} as const;

type Column = keyof typeof HEADERS;
const COLUMNS = Object.keys(HEADERS) as Column[];

export interface PackingRow {
	code: string;
	/** Boxes. */
	quantity: string;
	/** Pieces in a box. */
	pack: string;
	/** Yuan per piece. */
	piece: string;
	/** Centimetres. */
	width: string;
	length: string;
	height: string;
	weight_kg: string;
}

export interface PackingList {
	items: PackingRow[];
	/** Rows whose total differs from quantity × pack × price, for the user to check. */
	warnings: string[];
}

/** `value` rounded to at most `decimals` digits: 8.4000000001 -> "8.4". */
const rounded = (value: string, decimals: number) => String(Number(Number(value).toFixed(decimals)));

/** `rows`: the texts of the sheet's cells, by column. */
export function parsePackingList(rows: string[][]): PackingList {
	const headerIndex = rows.findIndex((row) => row.some((cell) => cell === HEADERS.quantity[0]));
	if (headerIndex < 0) throw new UserFacingError("Excelda sarlavha topilmadi: 件数 ustuni yo'q");
	const header = rows[headerIndex];
	const columns = Object.fromEntries(
		COLUMNS.map((column) => [column, header.findIndex((cell) => (HEADERS[column] as readonly string[]).includes(cell))]),
	) as Record<Column, number>;
	const missing = COLUMNS.filter((column) => column !== 'total' && columns[column] < 0);
	if (missing.length > 0) {
		throw new UserFacingError(`Excelda ustun topilmadi: ${missing.map((column) => HEADERS[column].join(' / ')).join(', ')}`);
	}

	const items: PackingRow[] = [];
	const warnings: string[] = [];
	for (const row of rows.slice(headerIndex + 1)) {
		const cell = (column: Column) => row[columns[column]] ?? '';
		const code = cell('code');
		// Totals and notes under the table have no code, quantity or price.
		if (!code || !(Number(cell('quantity')) > 0) || !(Number(cell('piece')) > 0)) continue;
		const item: PackingRow = {
			code,
			quantity: rounded(cell('quantity'), 0),
			pack: rounded(cell('pack'), 0),
			piece: rounded(cell('piece'), 6),
			// The sheet is in metres.
			width: rounded(String(Number(cell('width')) * 100), 2),
			length: rounded(String(Number(cell('length')) * 100), 2),
			height: rounded(String(Number(cell('height')) * 100), 2),
			weight_kg: rounded(cell('weight'), 3),
		};
		if (columns.total >= 0) {
			const total = Number(item.quantity) * Number(item.pack) * Number(item.piece);
			if (!(Math.abs(total - Number(cell('total'))) < 0.01)) {
				warnings.push(
					`${code}: ${item.quantity} × ${item.pack} × ${item.piece} = ${rounded(String(total), 2)}, Excelda ${cell('total') || "bo'sh"}`,
				);
			}
		}
		items.push(item);
	}
	if (items.length === 0) throw new UserFacingError('Excelda tovar qatori topilmadi');
	return { items, warnings };
}

/** Texts of the first sheet's cells. */
export async function readSheet(file: File): Promise<string[][]> {
	const { Workbook } = await import('exceljs');
	const workbook = new Workbook();
	try {
		await workbook.xlsx.load(await file.arrayBuffer());
	} catch {
		throw new UserFacingError("Faylni o'qib bo'lmadi: .xlsx fayl tanlang");
	}
	const rows: string[][] = [];
	workbook.worksheets[0]?.eachRow((row) => {
		const cells: string[] = [];
		for (let column = 1; column <= row.cellCount; column += 1) {
			const cell = row.getCell(column);
			// Formulas keep their last calculated result.
			const value = cell.result ?? cell.text;
			cells.push(String(value ?? '').trim());
		}
		rows.push(cells);
	});
	return rows;
}
