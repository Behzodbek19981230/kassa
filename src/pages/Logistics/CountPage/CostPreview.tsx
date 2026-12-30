import { Panel, Table, TableBody, TableHeader, TableRow } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Pair, TableStatus, Td, Th } from '@/pages/Logistics/components/shared';
import { formatCount, formatDollar } from '@/pages/Logistics/money';
import { useTripCountPreviewQuery } from '@/services/logistics/logistics.queries';
import type { CountPreviewPayload } from '@/services/logistics/logistics.types';

interface CostPreviewProps {
	tripId: number;
	/** null until every row is counted and the expenses are complete. */
	payload: CountPreviewPayload | null;
	stale: boolean;
}

/** "Tasdiqlansa asl narx": what each product would cost after this count. Nothing is saved. */
export default function CostPreview({ tripId, payload, stale }: CostPreviewProps) {
	const query = useTripCountPreviewQuery(tripId, payload);
	if (!payload) return null;
	const products = query.data?.products ?? [];

	return (
		<Panel title='Tasdiqlansa asl narx'>
			<div className={cn('overflow-x-auto transition-opacity', (stale || query.isFetching) && 'opacity-50')}>
				<Table>
					<TableHeader>
						<TableRow>
							<Th>Bizdagi tovar</Th>
							<Th num>Skladda bor</Th>
							<Th num>Hozirgi asl narx</Th>
							<Th num>Yangi kirim</Th>
							<Th num>Kirim narxi</Th>
							<Th num>Kirim summasi</Th>
							<Th num>Jami soni</Th>
							<Th num>Jami summa</Th>
							<Th num>Yangi asl narx</Th>
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableStatus query={query} count={products.length} colSpan={9} />
						{products.map((product) => (
							<TableRow key={product.warehouse}>
								<Td strong>{product.warehouse_name}</Td>
								<Td num>{formatCount(product.old_quantity)}</Td>
								<Td num>{product.old_cost_dollar === null ? '—' : formatDollar(product.old_cost_dollar)}</Td>
								<Td num>{formatCount(product.quantity)}</Td>
								<Td num>
									<Pair sum={product.unit_price} />
								</Td>
								<Td num>
									<Pair sum={product.amount_sum} />
								</Td>
								<Td num>{formatCount(product.new_quantity)}</Td>
								<Td num>{formatDollar(product.new_total_dollar)}</Td>
								<Td num strong className='text-base'>
									{product.new_cost_dollar === null ? '—' : formatDollar(product.new_cost_dollar)}
								</Td>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</Panel>
	);
}
