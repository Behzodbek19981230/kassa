import { useMemo } from 'react';
import { FilterCombobox } from '@/pages/Logistics/components/FilterFields';
import { Filter } from '@/pages/Logistics/components/shared';
import { createLogisticsWarehouseLoader } from '@/pages/TwoStageImport/options';
import { toId } from '@/pages/Logistics/useListParams';

export interface RouteFilterValue {
	company: string;
	warehouse: string;
}

/** "Qaysi logistika" + its warehouse. Picking another company clears the warehouse. */
export default function RouteFilters({
	value,
	onChange,
}: {
	value: RouteFilterValue;
	onChange: (value: RouteFilterValue) => void;
}) {
	const loadWarehouses = useMemo(() => createLogisticsWarehouseLoader(undefined, toId(value.company)), [value.company]);

	return (
		<>
			<Filter label='Qaysi logistika'>
				<FilterCombobox
					source='company'
					value={value.company}
					onChange={(company) => onChange({ company, warehouse: '' })}
				/>
			</Filter>
			<Filter label='Qaysi skladi'>
				<FilterCombobox
					source='warehouse'
					key={value.company}
					value={value.warehouse}
					onChange={(warehouse) => onChange({ ...value, warehouse })}
					loadOptions={loadWarehouses}
				/>
			</Filter>
		</>
	);
}
