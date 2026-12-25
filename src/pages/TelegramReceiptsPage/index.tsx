import { useSearchParams } from 'react-router-dom';
import DayReceipts from '@/pages/TelegramReceiptsPage/DayReceipts';
import DaysList from '@/pages/TelegramReceiptsPage/DaysList';

const DAY_PARAM = 'tg_date';

/**
 * "Mijoz telegramiga yuborishlar" tab of "Mijoz buyurtmalar tarixi": receipts sent to clients through the bot.
 * The open day lives in the URL (`tg_date`), so "Yuborilganlarni ko'rish" can link straight to it.
 */
export default function TelegramReceiptsTab() {
	const [searchParams, setSearchParams] = useSearchParams();
	const day = searchParams.get(DAY_PARAM);

	function setDay(value: string | null) {
		const next = new URLSearchParams(searchParams);
		if (value) next.set(DAY_PARAM, value);
		else next.delete(DAY_PARAM);
		setSearchParams(next);
	}

	if (day) return <DayReceipts key={day} date={day} onBack={() => setDay(null)} />;
	return <DaysList onOpenDay={setDay} />;
}
