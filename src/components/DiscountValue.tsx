import { discountRows } from '@/lib/discount';

/** A discount in a table cell: the dollar and the so'm one on their own lines, each only when it has a value. */
export default function DiscountValue({ item }: { item: Parameters<typeof discountRows>[0] }) {
	return discountRows(item).map(([label, text]) => (
		<div key={label} className='whitespace-nowrap'>
			{text}
		</div>
	));
}
