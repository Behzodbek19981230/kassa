import { useState } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import { Button, PanelHeaderAction } from '@/components/ui';
import { formatNumber } from '@/lib/number';
import DocumentsModal from '@/pages/StockCheck/components/DocumentsModal';
import { useCheckDocumentsQuery } from '@/services/stock-check/stock-check.queries';

interface DocumentsControlProps {
	checkId: number;
	skladName: string;
	brand?: number;
	readOnly: boolean;
}

/** Header button that opens the documents, and a warning while goods that may already be here aren't marked. */
export default function DocumentsControl({ checkId, skladName, brand, readOnly }: DocumentsControlProps) {
	const [open, setOpen] = useState(false);
	const { data } = useCheckDocumentsQuery(checkId, { model: brand, page: 1, limit: 1 });
	const unmarked = data?.summary?.incoming_unmarked ?? 0;

	return (
		<>
			<PanelHeaderAction>
				<Button type='button' variant='white' size='sm' className='order-first' onClick={() => setOpen(true)}>
					Band va yo'ldagi {data && formatNumber(data.pagination.total)}
				</Button>
			</PanelHeaderAction>
			{unmarked > 0 && (
				<div
					role='alert'
					className='mb-4 flex flex-wrap items-center gap-3 rounded border border-ca-orange bg-ca-orange/15 px-4 py-2.5 text-xs text-ca-heading'
				>
					<FaExclamationTriangle className='shrink-0 text-ca-orange' />
					<span className='min-w-0 flex-1'>
						{formatNumber(unmarked)} ta kirim hali bazaga qo'shilmagan (transfer, import yoki reys). Uning tovari
						skladga kelib bo'lgan bo'lsa, "Kirimlarni ko'rish"ni bosib belgilang. Belgilamasangiz, bu tovar bazada yo'q
						bo'lgani uchun sanaganda ortiqcha bo'lib chiqadi.
					</span>
					<Button type='button' variant='white' onClick={() => setOpen(true)}>
						Kirimlarni ko'rish
					</Button>
				</div>
			)}
			{open && (
				<DocumentsModal
					checkId={checkId}
					skladName={skladName}
					brand={brand}
					readOnly={readOnly}
					onClose={() => setOpen(false)}
				/>
			)}
		</>
	);
}
