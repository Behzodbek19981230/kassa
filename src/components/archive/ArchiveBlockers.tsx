import { formatNumber } from '@/lib/number';
import type { ArchiveBlocker, ArchiveBlockerItem } from '@/services/archive/archive.types';

/** One row of a blocker; every type fills its own few fields. */
function itemText(item: ArchiveBlockerItem) {
	return [
		item.name,
		item.code && [item.code, item.code_type, item.code_size && `(${item.code_size})`].filter(Boolean).join(' '),
		item.size && `o'lcham: ${item.size}`,
		item.sklad,
		item.client && `mijoz: ${item.client}`,
		item.consignor && `jo'natuvchi: ${item.consignor}`,
		item.transfer && `transfer: ${item.transfer}`,
		item.from_sklad && `${item.from_sklad} → ${item.to_sklad ?? ''}`,
		item.cargo && `yuk: ${item.cargo}`,
		item.logistics_warehouse,
		item.stock_check && `sanoq: ${item.stock_check}`,
		item.count !== undefined && `${formatNumber(item.count)} ta`,
	]
		.filter(Boolean)
		.join(' · ');
}

export default function ArchiveBlockers({ blockers }: { blockers: ArchiveBlocker[] }) {
	return (
		<div className='mt-3 max-h-[50vh] space-y-3 overflow-y-auto'>
			{/* The same type may come twice, so the index is the key. */}
			{blockers.map((blocker, index) => {
				const items = blocker.items ?? [];
				const rest = (blocker.total ?? items.length) - items.length;
				return (
					<div key={index}>
						<p className='font-semibold text-ca-heading'>{blocker.message}</p>
						<ul className='mt-1 list-disc pl-5'>
							{items.map((item, i) => (
								<li key={i}>{itemText(item)}</li>
							))}
						</ul>
						{rest > 0 && <p className='mt-1'>va yana {formatNumber(rest)} ta</p>}
					</div>
				);
			})}
		</div>
	);
}
