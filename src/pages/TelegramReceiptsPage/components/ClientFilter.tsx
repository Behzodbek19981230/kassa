import { Combobox, type ComboboxLoadParams, type ComboboxLoadResult } from '@/components/ui';
import { clientService } from '@/services/client/client.service';
import { useClientQuery } from '@/services/client/client.queries';

const loadClientOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
	const result = await clientService.list({ search: search || undefined, page, limit: 20 });
	return {
		options: result.results.map((c) => ({ value: String(c.id), label: c.fio })),
		hasMore: result.pagination.currentPage < result.pagination.lastPage,
	};
};

interface ClientFilterProps {
	client?: number;
	onChange: (client?: number) => void;
}

/** "Mijoz" filter: narrows the receipts to one client. */
export default function ClientFilter({ client, onChange }: ClientFilterProps) {
	// The client comes from the URL, so its name may not be known yet.
	const { data } = useClientQuery(client);
	return (
		<div className='w-64'>
			<p className='mb-1 text-xs text-ca-heading'>Mijoz</p>
			<Combobox
				value={client ? String(client) : ''}
				selectedLabel={data?.fio}
				onChange={(value) => onChange(value ? Number(value) : undefined)}
				loadOptions={loadClientOptions}
				placeholder='Barchasi'
				clearable
			/>
		</div>
	);
}
