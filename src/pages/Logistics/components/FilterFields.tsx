import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Combobox, Input } from '@/components/ui';
import type { ComboboxProps } from '@/components/ui/Combobox';
import { FILTER_FIELD_CLASS, FILTER_SOURCES } from '@/pages/Logistics/options';
import { toId } from '@/pages/Logistics/useListParams';

interface FilterComboboxProps extends Pick<ComboboxProps, 'loadOptions' | 'wrapOptions'> {
	source: keyof typeof FILTER_SOURCES;
	/** Id from the URL. */
	value: string;
	onChange: (value: string) => void;
}

/** Filter by a record. The URL holds only its id, so the name is remembered when picked, or loaded for a direct link. */
export function FilterCombobox({ source, value, onChange, loadOptions, wrapOptions }: FilterComboboxProps) {
	const queryClient = useQueryClient();
	const { load, label } = FILTER_SOURCES[source];
	const labelKey = (id: string) => ['logistics-filter-label', source, id];
	const { data: selectedLabel } = useQuery({
		queryKey: labelKey(value),
		queryFn: () => label(Number(value)),
		enabled: toId(value) !== undefined,
		staleTime: Infinity,
		retry: false,
	});

	return (
		<Combobox
			value={value}
			selectedLabel={selectedLabel}
			onChange={(id, option) => {
				if (option) queryClient.setQueryData(labelKey(id), option.label);
				onChange(id);
			}}
			loadOptions={loadOptions ?? load}
			placeholder='Barchasi'
			className={FILTER_FIELD_CLASS}
			wrapOptions={wrapOptions}
			clearable
		/>
	);
}

const SEARCH_DELAY_MS = 400;

/** Search box that reports its text once typing stops. */
export function SearchInput({
	value,
	onChange,
	label,
	placeholder,
}: {
	value: string;
	onChange: (value: string) => void;
	label: string;
	placeholder?: string;
}) {
	const [text, setText] = useState(value);
	const [seen, setSeen] = useState(value);
	const [sent, setSent] = useState(value);
	// Changed from outside (e.g. the menu link clears the URL), not by this box.
	if (value !== seen) {
		setSeen(value);
		if (value !== sent) {
			setText(value);
			setSent(value);
		}
	}

	// The filters may have changed since the key was pressed, so the timer calls the latest handler.
	const latestOnChange = useRef(onChange);
	useEffect(() => {
		latestOnChange.current = onChange;
	});
	useEffect(() => {
		const next = text.trim();
		if (next === sent) return;
		const timer = window.setTimeout(() => {
			setSent(next);
			latestOnChange.current(next);
		}, SEARCH_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [text, sent]);

	return (
		<Input
			aria-label={label}
			placeholder={placeholder}
			className={FILTER_FIELD_CLASS}
			value={text}
			onChange={(e) => setText(e.target.value)}
		/>
	);
}
