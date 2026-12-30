import { useSearchParams } from 'react-router-dom';
import DayReceipts from '@/pages/TelegramReceiptsPage/DayReceipts';
import DaysList from '@/pages/TelegramReceiptsPage/DaysList';
import { ALL_DAYS } from '@/pages/TelegramReceiptsPage/utils';

const DAY_PARAM = 'tg_date';
const CLIENT_PARAM = 'tg_client';

/**
 * "Mijoz telegramiga yuborishlar" tab of "Mijoz buyurtmalar tarixi": receipts sent to clients through the bot.
 * The open day (`tg_date`) and the picked client (`tg_client`) live in the URL, so "Yuborilganlarni ko'rish" can link
 * straight to them. `tg_date=all` is one client's receipts of every day.
 */
export default function TelegramReceiptsTab() {
	const [searchParams, setSearchParams] = useSearchParams();
	const day = searchParams.get(DAY_PARAM);
	const client = Number(searchParams.get(CLIENT_PARAM)) || undefined;

	function open(nextDay: string | null, nextClient?: number) {
		const next = new URLSearchParams(searchParams);
		if (nextDay) next.set(DAY_PARAM, nextDay);
		else next.delete(DAY_PARAM);
		if (nextClient) next.set(CLIENT_PARAM, String(nextClient));
		else next.delete(CLIENT_PARAM);
		setSearchParams(next);
	}

	// Every day at once is only for one client.
	if (day && (day !== ALL_DAYS || client)) {
		return (
			<DayReceipts
				// Another day or client is another list: the ticked rows must not carry over.
				key={`${day}:${client ?? ''}`}
				date={day === ALL_DAYS ? undefined : day}
				client={client}
				onClientChange={(value) => open(day === ALL_DAYS && !value ? null : day, value)}
				onBack={() => open(null, client)}
			/>
		);
	}
	return (
		<DaysList
			key={client ?? ''}
			client={client}
			onClientChange={(value) => open(null, value)}
			onOpenDay={(value) => open(value, client)}
		/>
	);
}
