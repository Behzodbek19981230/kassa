import { useState } from 'react';
import { FaCopy, FaExclamationTriangle } from 'react-icons/fa';
import {
	AlertBlock,
	Button,
	Checkbox,
	Input,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	useNotification,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { ROLE } from '@/lib/permissions';
import { useRegisterTelegramBotMutation } from '@/services/user/user.queries';
import { isSystemUser, type User } from '@/services/user/user.types';

interface TelegramBotRegisterModalProps {
	open: boolean;
	setOpen: (open: boolean) => void;
	item: User;
}

/** What the bot sends, by role; `is_send_bot` turns all of it off except the broken goods claims. */
function botMessages(user: User) {
	const roleKey = user.roles?.key;
	if (!isSystemUser(user)) {
		return ["Biriktirilgan buyurtma va transferning yig'ish ro'yxati (rasm)"];
	}
	if (roleKey === ROLE.SUPER_ADMIN) {
		return [
			"Hamma hodimning buyurtma, qarz to'lovi, vozvrat, import va transferlari",
			'Hamma hodimning oylik, bonus va jarimalari',
			'Tizimga kirish va foydalanuvchi bloklanishi',
			"Singan tovar arizalari (xabarnoma o'chirilgan bo'lsa ham)",
		];
	}
	return [
		"O'zi yaratgan buyurtma, qarz to'lovi, vozvrat, import va transfer",
		"O'zining oyligi, bonusi va jarimasi",
		...(roleKey === ROLE.ADMIN || roleKey === ROLE.MANAGER
			? ["Singan tovar arizalari (xabarnoma o'chirilgan bo'lsa ham)"]
			: []),
	];
}

export default function TelegramBotRegisterModal({ open, setOpen, item }: TelegramBotRegisterModalProps) {
	const { notify } = useNotification();
	const [isSendBot, setIsSendBot] = useState(item.is_send_bot ?? true);
	const [copied, setCopied] = useState(false);
	const registerMutation = useRegisterTelegramBotMutation();

	async function handleCopy() {
		if (!item.telegram_connect_code) return;
		await navigator.clipboard.writeText(item.telegram_connect_code);
		setCopied(true);
		setTimeout(() => setCopied(false), 1500);
	}

	async function handleSave() {
		try {
			await registerMutation.mutateAsync({
				id: item.id,
				payload: { is_send_bot: isSendBot },
			});
			notify({ title: "Hodim Telegram bot uchun ro'yxatga olindi" });
			setOpen(false);
		} catch (err) {
			notify({ title: getApiErrorMessage(err, 'Xatolik yuz berdi') });
		}
	}

	return (
		<Modal open={open} onOpenChange={setOpen}>
			<ModalContent className='max-w-lg'>
				<ModalHeader>
					<ModalTitle>Hodimni Telegram Botdan ro'yxatdan o'tkazish</ModalTitle>
				</ModalHeader>
				<ModalBody className='space-y-3'>
					{item.telegram_connect_code && (
						<AlertBlock variant='danger' title='Eslatma' icon={<FaExclamationTriangle />}>
							Hodim o'z Telegramidan kompaniya botiga kirib{' '}
							<span className='font-semibold'>/connect {item.telegram_connect_code}</span> deb
							yozadi. Shunda "Telegram akkauntingiz user profilingizga ulandi" ga o'xshash xabar
							olinadi. Shundan so'ng hodimning telegramiga xabarnoma boradi.
						</AlertBlock>
					)}

					<Checkbox
						className='my-2'
						id='is_send_bot'
						label='Bot orqali xabarnoma olsinmi?'
						checked={isSendBot}
						onCheckedChange={setIsSendBot}
					/>
					<div>
						<p className='mb-1 text-xs font-semibold text-ca-heading'>Bu hodimga boradigan xabarlar</p>
						<ul className='m-0 list-disc space-y-0.5 pl-4'>
							{botMessages(item).map((message) => (
								<li key={message}>{message}</li>
							))}
						</ul>
					</div>

					{item.telegram_connect_code && (
						<div>
							<label className='mb-1 block text-xs font-semibold text-ca-heading'>
								Telegram ulanish kodi
							</label>
							<div className='flex gap-2'>
								<Input value={item.telegram_connect_code} disabled />
								<Button
									type='button'
									variant='white'
									size='icon'
									aria-label='Nusxalash'
									onClick={handleCopy}
								>
									<FaCopy />
								</Button>
							</div>
							{copied && <p className='mt-1 text-[11px] text-ca-green'>Nusxalandi</p>}
						</div>
					)}

					<div>
						<label className='mb-1 block text-xs font-semibold text-ca-heading'>Telegram ID</label>
						<Input value={item.telegram_id != null ? String(item.telegram_id) : ''} disabled />
					</div>
				</ModalBody>
				<ModalFooter>
					<Button variant='white' onClick={() => setOpen(false)}>
						Bekor qilish
					</Button>
					<Button variant='theme' onClick={handleSave} loading={registerMutation.isPending}>
						Saqlash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
