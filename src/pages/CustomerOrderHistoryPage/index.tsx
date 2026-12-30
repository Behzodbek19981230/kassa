import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Panel, Tabs } from '@/components/ui';
import { useCurrentCompany } from '@/lib/company';
import { usePermissions } from '@/lib/permissions';
import { useOrderCartGroupedListQuery } from '@/services/order-cart/order-cart.queries';
import { useBrokenClaimNewCountQuery } from '@/services/broken-claim/broken-claim.queries';
import { useDebtRepaymentGroupedListQuery } from '@/services/debt-repayment/debt-repayment.queries';
import OrderAccountHistoryTable from '@/pages/CustomerOrderHistoryPage/components/OrderAccountHistoryTable';
import EmployeeBotTab from '@/pages/CustomerOrderHistoryPage/components/EmployeeBotTab';
import BrokenClaimsTab from '@/pages/BrokenClaimsPage';
import DebtRepaymentPage from '@/pages/settings/DebtRepaymentPage';
import TelegramReceiptsTab from '@/pages/TelegramReceiptsPage';
import SendReceiptsButton from '@/pages/TelegramReceiptsPage/components/SendReceiptsButton';

const TABS = ['debtors', 'debt-repayments', 'broken-claims', 'telegram', 'employee-bot'] as const;

export default function CustomerOrderHistoryPage() {
	const navigate = useNavigate();
	const { canWrite } = useCurrentCompany();
	const {
		canReviewDebtRepayment,
		canManageOrderCart,
		canSendTelegramReceipts,
		orderStaffIsSklad,
		canViewBrokenClaims,
	} = usePermissions();
	const [searchParams, setSearchParams] = useSearchParams();
	const tabParam = searchParams.get('tab');
	// "Mijoz telegramiga yuborishlar" is for Super Admin, Admin and Manager; anyone else asking for it gets the first tab.
	// "Hodim Telegram Yuborish" is for the roles that assign orders; "Singan tovarlar" is Super Admin, Admin and Manager only.
	const activeTab =
		TABS.find(
			(tab) =>
				tab === tabParam &&
				(tab !== 'telegram' || canSendTelegramReceipts) &&
				(tab !== 'employee-bot' || orderStaffIsSklad !== null) &&
				(tab !== 'broken-claims' || canViewBrokenClaims),
		) ?? 'all';
	const [refetchActive, setRefetchActive] = useState<() => void>(() => () => undefined);

	const { data: cartDraftData } = useOrderCartGroupedListQuery({ is_active: true, limit: 1 }, canManageOrderCart);
	const cartDraftCount = cartDraftData?.pagination.total ?? 0;

	// Unread count for the "To'langan qarzlar" tab badge (whoever may confirm payments), fetched even while another tab is open.
	const { data: debtRepaymentData } = useDebtRepaymentGroupedListQuery({ page: 1, limit: 1 }, canReviewDebtRepayment);
	const debtRepaymentUnread = debtRepaymentData?.unreadTotal ?? 0;

	const { data: newClaimCount = 0 } = useBrokenClaimNewCountQuery(canViewBrokenClaims);

	const renderPanel = (isDebtorOnly: boolean) => (
		<Panel
			title="Ro'yxat"
			actions={
				// The "Mijozdan qarzdorlik" tab has no cart or Telegram button.
				!isDebtorOnly && (
					<>
						{canSendTelegramReceipts && <SendReceiptsButton defaultType='order' />}
						{canManageOrderCart && (
							<Button type='button' variant='danger' size='sm' onClick={() => navigate('/order-cart')}>
								Karzinka {cartDraftCount > 0 && `(${cartDraftCount})`}
							</Button>
						)}
					</>
				)
			}
			onReload={() => refetchActive()}
			className='mb-0'
		>
			<OrderAccountHistoryTable
				isDebtorOnly={isDebtorOnly}
				canWrite={canWrite}
				onRefetchReady={(fn) => setRefetchActive(() => fn)}
			/>
		</Panel>
	);

	return (
		<Tabs
			value={activeTab}
			onValueChange={(tab) => setSearchParams(tab === 'all' ? {} : { tab }, { replace: false })}
			items={[
				{
					value: 'all',
					label: 'Buyurtmalar',
					content: renderPanel(false),
				},
				{
					value: 'debt-repayments',
					label: (
						<span className='flex items-center gap-1.5'>
							To'langan qarzlar
							{canReviewDebtRepayment && debtRepaymentUnread > 0 && <Badge variant='danger'>{debtRepaymentUnread}</Badge>}
						</span>
					),
					content: <DebtRepaymentPage />,
				},
				{
					value: 'debtors',
					label: 'Mijozdan qarzdorlik',
					content: renderPanel(true),
				},
				...(canViewBrokenClaims
					? [
							{
								value: 'broken-claims',
								label: (
									<span className='flex items-center gap-1.5'>
										Singan tovarlar
										{newClaimCount > 0 && (
											<Badge variant='danger' title='Yangi arizalar'>
												{newClaimCount}
											</Badge>
										)}
									</span>
								),
								content: <BrokenClaimsTab />,
							},
						]
					: []),
				...(canSendTelegramReceipts
					? [{ value: 'telegram', label: 'Mijoz telegramiga yuborishlar', content: <TelegramReceiptsTab /> }]
					: []),
				...(orderStaffIsSklad !== null
					? [{ value: 'employee-bot', label: 'Hodim Telegram Yuborish', content: <EmployeeBotTab isSklad={orderStaffIsSklad} /> }]
					: []),
			]}
		/>
	);
}
