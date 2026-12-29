import { useState } from 'react';
import {
	Badge,
	Button,
	DatePicker,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Table,
	TableBody,
	TableHeader,
	TableRow,
	useNotification,
} from '@/components/ui';
import { formatDate } from '@/lib/date';
import { getApiErrorMessage } from '@/lib/errors';
import { formatNumber } from '@/lib/number';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { Pager, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { useCheckDocumentsQuery, useMarkDocumentsMutation } from '@/services/stock-check/stock-check.queries';
import type { CheckDocumentPayload, DocumentDirection } from '@/services/stock-check/stock-check.types';

const SECTIONS: { direction: DocumentDirection; title: string; hint: string }[] = [
	{
		direction: 'out',
		title: 'Skladdan chiqayotgan',
		hint: "Bular bazadan ayrilgan, lekin tovari hali skladda turibdi. Olib ketilgan bo'lsa, belgisini olib tashlang.",
	},
	{
		direction: 'in',
		title: 'Skladga kelayotgan',
		hint: "Bular bazaga hali qo'shilmagan. Tovari skladga kelib bo'lgan bo'lsa, belgilang.",
	},
];

interface DocumentsModalProps {
	checkId: number;
	skladName: string;
	/** Only the documents with goods of this model. */
	brand?: number;
	readOnly: boolean;
	onClose: () => void;
}

/** "Band va yo'ldagi tovarlar": which documents' goods stand in the sklad while it is counted. */
export default function DocumentsModal({ checkId, skladName, brand, readOnly, onClose }: DocumentsModalProps) {
	const { notify } = useNotification();
	const mutation = useMarkDocumentsMutation(checkId);
	const [search, setSearch] = useState('');
	const [before, setBefore] = useState('');

	async function mark(payload: CheckDocumentPayload) {
		try {
			const { changed } = await mutation.mutateAsync(payload);
			if ('bulk' in payload) notify({ title: `${formatNumber(changed)} ta buyurtma belgilandi` });
		} catch (err) {
			notify({ title: 'Xatolik', text: getApiErrorMessage(err, "Belgilab bo'lmadi") });
		}
	}

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-[940px]'>
				<ModalHeader>
					<ModalTitle>{skladName}: band va yo'ldagi tovarlar</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<SearchInput label='Hujjat qidirish' placeholder='Hujjat raqami yoki kimniki' value={search} onChange={setSearch} />
					{SECTIONS.map(({ direction, title, hint }) => (
						<section key={direction} className='mt-5'>
							<h3 className='text-sm font-semibold text-ca-heading'>{title}</h3>
							<p className='mt-1 mb-2'>{hint}</p>
							{direction === 'out' && !readOnly && (
								<div className='mb-2 flex flex-wrap items-center gap-2'>
									Shu sanadan oldingi buyurtmalarning hammasi:
									<DatePicker className='w-40' value={before} onChange={setBefore} />
									<Button
										type='button'
										variant='white'
										disabled={!before || mutation.isPending}
										onClick={() => mark({ bulk: { kind: 'order', before, here: false } })}
									>
										Olib ketilgan
									</Button>
								</div>
							)}
							<DocumentsTable
								// A new search starts from the first page.
								key={search}
								checkId={checkId}
								params={{ direction, search: search || undefined, model: brand }}
								disabled={readOnly || mutation.isPending}
								onMark={(key, here) => mark({ items: [{ key, here }] })}
							/>
						</section>
					))}
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Yopish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}

function DocumentsTable({
	checkId,
	params,
	disabled,
	onMark,
}: {
	checkId: number;
	params: { direction: DocumentDirection; search?: string; model?: number };
	disabled: boolean;
	onMark: (key: string, here: boolean) => void;
}) {
	const [page, setPage] = useState(1);
	const [limit, setLimit] = useState(25);
	const query = useCheckDocumentsQuery(checkId, { ...params, page, limit });
	const rows = query.data?.results ?? [];

	return (
		<>
			<div className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Skladda</Th>
							<Th>Hujjat</Th>
							<Th>Kimniki</Th>
							<Th>Sana</Th>
							<Th>Holati</Th>
							<Th num>Soni</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={rows.length} colSpan={6} empty="Hujjat yo'q" />
						{rows.map((document) => (
							<TableRow key={document.key}>
								<Td>
									<input
										type='checkbox'
										className='block h-[18px] w-[18px] cursor-pointer accent-ca-theme disabled:cursor-not-allowed'
										aria-label={`${document.title}: tovari skladda`}
										checked={document.here}
										disabled={disabled}
										onChange={(e) => onMark(document.key, e.target.checked)}
									/>
								</Td>
								<Td strong>{document.title}</Td>
								<Td>{document.owner}</Td>
								<Td>{formatDate(document.date)}</Td>
								<Td>
									<Badge variant='warning' className='px-2 py-1 text-[11px] whitespace-nowrap'>
										{document.state}
									</Badge>
								</Td>
								<Td num>{formatNumber(document.quantity)}</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Pager
				meta={query.data?.pagination}
				page={page}
				limit={limit}
				onPage={setPage}
				onLimit={(value) => {
					setLimit(value);
					setPage(1);
				}}
			/>
		</>
	);
}
