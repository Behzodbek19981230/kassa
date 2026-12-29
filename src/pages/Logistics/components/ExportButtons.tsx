import { useState } from 'react';
import { FaFileExcel, FaFilePdf } from 'react-icons/fa';
import { Button, useNotification } from '@/components/ui';
import { downloadBlob } from '@/lib/blob';
import { getApiErrorMessageAsync } from '@/lib/errors';
import { type ExportFormat, logisticsService } from '@/services/logistics/logistics.service';

const FORMATS = [
	{ format: 'pdf', label: 'PDF', Icon: FaFilePdf },
	{ format: 'xlsx', label: 'Excel', Icon: FaFileExcel },
] as const;

interface ExportButtonsProps {
	/** Path of the list or document under `/logistics/` (or what `load` expects). */
	path: string;
	/** The list's filters, without page and limit: the file has every matching row. */
	params?: object;
	/** File name without the extension. */
	name: string;
	/** Loads the file; the Logistika endpoints by default. */
	load?: (path: string, format: ExportFormat, params?: object) => Promise<Blob>;
}

export default function ExportButtons({ path, params, name, load = logisticsService.exportFile }: ExportButtonsProps) {
	const { notify } = useNotification();
	const [loading, setLoading] = useState<ExportFormat | null>(null);

	async function handleExport(format: ExportFormat) {
		setLoading(format);
		try {
			downloadBlob(await load(path, format, params), `${name}.${format}`);
		} catch (err) {
			notify({ title: 'Xatolik', text: await getApiErrorMessageAsync(err, "Faylni yuklab bo'lmadi") });
		} finally {
			setLoading(null);
		}
	}

	return (
		<>
			{FORMATS.map(({ format, label, Icon }) => (
				<Button
					key={format}
					type='button'
					variant='warning'
					size='sm'
					loading={loading === format}
					disabled={loading !== null}
					onClick={() => handleExport(format)}
				>
					<Icon className='mr-1.5' /> {label}
				</Button>
			))}
		</>
	);
}
