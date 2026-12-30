import { Navigate, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { useSessionWatcher } from '@/lib/session';
import ImportRoute from '@/components/auth/ImportRoute';
import DebtRepaymentDraftRoute from '@/components/auth/DebtRepaymentDraftRoute';
import SoldHistoryRoute from '@/components/auth/SoldHistoryRoute';
import ProductCategoriesRoute from '@/components/auth/ProductCategoriesRoute';
import OrderCartRoute from '@/components/auth/OrderCartRoute';
import WarehouseReportRoute from '@/components/auth/WarehouseReportRoute';
import ClientsRoute from '@/components/auth/ClientsRoute';
import WarehousePricesRoute from '@/components/auth/WarehousePricesRoute';
import SuperAdminRoute from '@/components/auth/SuperAdminRoute';
import LogistikaRoute from '@/components/auth/LogistikaRoute';
import LogisticsRoute from '@/components/auth/LogisticsRoute';
import WarehouseProductsRoute from '@/components/auth/WarehouseProductsRoute';
import OrderAndDebtRoute from '@/components/auth/OrderAndDebtRoute';
import ConsignorRoute from '@/components/auth/ConsignorRoute';
import MyDebtRoute from '@/components/auth/MyDebtRoute';
import ClientDebtorRoute from '@/components/auth/ClientDebtorRoute';
import CatalogRoute from '@/components/auth/CatalogRoute';
import KassaRoute from '@/components/auth/KassaRoute';
import PaymentCardsRoute from '@/components/auth/PaymentCardsRoute';
import UsersRoute from '@/components/auth/UsersRoute';
import Layout from '@/components/layout/Layout';
import Dashboard from '@/pages/Dashboard';
import LoginPage from '@/pages/LoginPage';

import ProductCategoriesPage from '@/pages/system/ProductCategoriesPage';
import ConsignorPage from '@/pages/system/ConsignorPage';
import UserPage from '@/pages/system/UserPage';
import CompanyPage from '@/pages/system/CompanyPage';
import CompanyFormPage from '@/pages/system/CompanyPage/CompanyFormPage';
import LocationPage from '@/pages/system/LocationPage';
import SkladTypePage from '@/pages/system/SkladTypePage';
import CountryPage from '@/pages/system/CountryPage';
import PaymentCardPage from '@/pages/system/PaymentCardPage';
import PaymentCardPaymentsPage from '@/pages/system/PaymentCardPaymentsPage';
import WarehousePage from '@/pages/WarehousePage';
import WarehouseFormPage from '@/pages/WarehousePage/WarehouseFormPage';
import WarehouseProductsPage from '@/pages/WarehouseProductsPage';
import CatalogPage from '@/pages/CatalogPage';
import PlaceOrderPage from '@/pages/PlaceOrderPage';
import ImportPage from '@/pages/ImportPage';
import CustomerOrderHistoryPage from '@/pages/CustomerOrderHistoryPage';
import CartDraftsPage from '@/pages/CartDraftsPage';
import OrderDeleteHistoryPage from '@/pages/OrderDeleteHistoryPage';
import OrderDeleteHistoryDetailPage from '@/pages/OrderDeleteHistoryDetailPage';
import OrderCartPage from '@/pages/OrderCartPage';
import OrderAccountHistoryDetailPage from '@/pages/OrderAccountHistoryDetailPage';
import OrderAccountHistoryEditPage from '@/pages/OrderAccountHistoryEditPage';
import OrderAndDebtPage from '@/pages/OrderAndDebtPage';
import VozvratPage from '@/pages/VozvratPage';
import VozvratOrderHistoryPage from '@/pages/VozvratOrderHistoryPage';
import VozvratOrderHistoryDetailPage from '@/pages/VozvratOrderHistoryDetailPage';
import VozvratOrderHistoryEditPage from '@/pages/VozvratOrderHistoryEditPage';
import BrokenClaimsRoute from '@/components/auth/BrokenClaimsRoute';
import BrokenClaimDetailPage from '@/pages/BrokenClaimDetailPage';
import WarehouseTransferRoute from '@/components/auth/WarehouseTransferRoute';
import WarehouseTransferPage from '@/pages/WarehouseTransferPage';
import WarehouseTransferHistoryPage from '@/pages/WarehouseTransferHistoryPage';
import WarehouseTransferDetailPage from '@/pages/WarehouseTransferDetailPage';
import WarehouseTransferEditPage from '@/pages/WarehouseTransferEditPage';
import WarehouseAccountPage from '@/pages/WarehouseAccountPage';
import WarehouseAccountDetailPage from '@/pages/WarehouseAccountDetailPage';
import WarehouseAccountEditPage from '@/pages/WarehouseAccountEditPage';
import MyDebtPage from '@/pages/MyDebtPage';
import MyDebtDetailPage from '@/pages/MyDebtDetailPage';
import ExpensePage from '@/pages/system/ExpensePage';
import AboutPage from '@/pages/system/AboutPage';
import CompanyEventLogPage from '@/pages/system/CompanyEventLogPage';
import ClientPage from '@/pages/settings/ClientPage';
import ClientKeshbekHistoryPage from '@/pages/settings/ClientKeshbekHistoryPage';
import DebtRepaymentPage from '@/pages/settings/DebtRepaymentPage';
import ClientDebtorPage from '@/pages/settings/ClientDebtorPage';
import DebtRepaymentDraftPage from '@/pages/settings/DebtRepaymentDraftPage';
import SoldHistoryPage from '@/pages/settings/SoldHistoryPage';
import SoldHistoryDayPage from '@/pages/settings/SoldHistoryPage/DayPage';
import SoldProductsPage from '@/pages/settings/SoldProductsPage';
import SoldProductsDayPage from '@/pages/settings/SoldProductsPage/DayPage';
import EmployeeStatisticsPage from '@/pages/settings/EmployeeStatisticsPage';
import DebtRepaymentDeleteHistoryPage from '@/pages/DebtRepaymentDeleteHistoryPage';
import DebtRepaymentDeleteHistoryDetailPage from '@/pages/DebtRepaymentDeleteHistoryDetailPage';
import TelegramBroadcastPage from '@/pages/TelegramBroadcastPage';
import UserDetailPage from '@/pages/system/UserDetailPage';
import UserPayrollPage from '@/pages/system/UserPayrollPage';
import TelegramBroadcastCreatePage from '@/pages/TelegramBroadcastPage/CreatePage';
import TelegramBroadcastDetailPage from '@/pages/TelegramBroadcastPage/DetailPage';
import ChinaDebtPage from '@/pages/TwoStageImport/ChinaDebtPage';
import LogisticsHistoryPage from '@/pages/Logistics/HistoryPage';
import CargoDetailPage from '@/pages/Logistics/CargoDetailPage';
import CargoFormPage from '@/pages/Logistics/CargoFormPage';
import TripDetailPage from '@/pages/Logistics/TripDetailPage';
import TripFormPage from '@/pages/Logistics/TripFormPage';
import { CargoCountPage, TripCountPage } from '@/pages/Logistics/CountPage';
import LogisticsStockPage from '@/pages/Logistics/StockPage';
import LogisticsEntryPage from '@/pages/Logistics/EntryPage';
import LogisticsCostPage from '@/pages/Logistics/CostPage';
import LogisticsProductsPage from '@/pages/Logistics/ProductsPage';
import LogisticsFirmsPage from '@/pages/Logistics/FirmsPage';
import LogisticsDebtsPage from '@/pages/Logistics/DebtsPage';
import LogisticsAdjustmentsPage from '@/pages/Logistics/AdjustmentPage';
import StockCheckPage from '@/pages/StockCheck';
import StockCheckDetailPage from '@/pages/StockCheck/CheckPage';
import StockCheckModelPage from '@/pages/StockCheck/ModelPage';
import KassaOverviewPage from '@/pages/kassa/KassaOverviewPage';
import KassaCurrentPage from '@/pages/kassa/KassaCurrentPage';
import KassaMovementsPage from '@/pages/kassa/KassaMovementsPage';
import KassaClosePage from '@/pages/kassa/KassaClosePage';
import KassaClosingsPage from '@/pages/kassa/KassaClosingsPage';
import KassaClosingDetailPage from '@/pages/kassa/KassaClosingDetailPage';

export default function App() {
	useSessionWatcher();
	return (
		<Routes>
			<Route path='login' element={<LoginPage />} />

			<Route element={<ProtectedRoute />}>
				<Route element={<Layout />}>
					<Route element={<SuperAdminRoute />}>
						<Route index element={<Dashboard />} />
					</Route>

					<Route element={<WarehouseProductsRoute />}>
						<Route path='warehouse-products' element={<WarehouseProductsPage />} />
					</Route>
					{/* "Katalog": for now only is_staff users (test). */}
					<Route element={<CatalogRoute />}>
						<Route path='catalog' element={<CatalogPage />} />
					</Route>
					<Route path='place-order' element={<PlaceOrderPage />} />
					<Route element={<ImportRoute />}>
						<Route path='import' element={<ImportPage />} />
					</Route>
					{/* "Logistika": every role except Sotuvchi; documents, debts and costs are Super Admin only. */}
					<Route element={<LogisticsRoute />}>
						<Route path='logistics' element={<Navigate to='/logistics/history' replace />} />
						<Route path='logistics/history' element={<LogisticsHistoryPage />} />
						<Route path='logistics/history/cargos/:id' element={<CargoDetailPage />} />
						<Route path='logistics/history/cargos/:id/count' element={<CargoCountPage />} />
						<Route path='logistics/history/trips/:id' element={<TripDetailPage />} />
						<Route path='logistics/history/trips/:id/count' element={<TripCountPage />} />
						<Route path='logistics/stock' element={<LogisticsStockPage />} />
						<Route path='logistics/entries' element={<LogisticsEntryPage />} />
						<Route path='logistics/products' element={<LogisticsProductsPage />} />
						<Route path='logistics/firms' element={<LogisticsFirmsPage />} />
						<Route element={<SuperAdminRoute />}>
							<Route path='logistics/history/cargos/create' element={<CargoFormPage />} />
							<Route path='logistics/history/cargos/:id/edit' element={<CargoFormPage />} />
							<Route path='logistics/history/trips/create' element={<TripFormPage />} />
							<Route path='logistics/history/trips/:id/edit' element={<TripFormPage />} />
							<Route path='logistics/entries/cost/:warehouseId' element={<LogisticsCostPage />} />
							<Route path='logistics/debts' element={<LogisticsDebtsPage />} />
							<Route path='logistics/adjustments' element={<LogisticsAdjustmentsPage />} />
							{/* Debts to China consignors kept before /logistics/debt/; not in the menu any more. */}
							<Route path='two-stage-import/china-debts' element={<ChinaDebtPage />} />
						</Route>
						{/* The old two-stage import, whose endpoints no longer exist. */}
						<Route path='two-stage-import/*' element={<Navigate to='/logistics/history' replace />} />
					</Route>
					<Route element={<SuperAdminRoute />}>
						<Route path='settings/debt-repayments' element={<DebtRepaymentPage />} />
						<Route path='settings/debt-repayments-drafts/deleted' element={<DebtRepaymentDeleteHistoryPage />} />
						<Route
							path='settings/debt-repayments-drafts/deleted/:id'
							element={<DebtRepaymentDeleteHistoryDetailPage />}
						/>
						<Route path='settings/clients/:id/keshbek-history' element={<ClientKeshbekHistoryPage />} />
						<Route path='cart-drafts/deleted-orders' element={<OrderDeleteHistoryPage />} />
						<Route path='cart-drafts/deleted-orders/:id' element={<OrderDeleteHistoryDetailPage />} />
					</Route>
					<Route element={<WarehouseReportRoute />}>
						<Route path='warehouse-report' element={<WarehouseAccountPage />} />
						<Route path='warehouse-report/:id' element={<WarehouseAccountDetailPage />} />
						<Route path='warehouse-report/:id/edit' element={<WarehouseAccountEditPage />} />
					</Route>
					{/* "Sklad tekshiruvi": Super Admin only. */}
					<Route element={<SuperAdminRoute />}>
						<Route path='stock-check' element={<StockCheckPage />} />
						<Route path='stock-check/:id' element={<StockCheckDetailPage />} />
						<Route path='stock-check/:id/models/:brand' element={<StockCheckModelPage />} />
					</Route>
					<Route element={<ProductCategoriesRoute />}>
						<Route path='system/product-categories' element={<ProductCategoriesPage />} />
						<Route path='system/models' element={<Navigate to='/system/product-categories' replace />} />
					</Route>
					<Route element={<DebtRepaymentDraftRoute />}>
						<Route path='settings/debt-repayments-drafts' element={<DebtRepaymentDraftPage />} />
					</Route>
					<Route element={<OrderCartRoute />}>
						<Route path='order-cart' element={<OrderCartPage />} />
						<Route path='cart-drafts' element={<CartDraftsPage />} />
					</Route>
					<Route path='customer-order-history' element={<CustomerOrderHistoryPage />} />
					{/* "Sotilgan tovarlar tarixi": Super Admin, Admin, Manager. */}
					<Route element={<SoldHistoryRoute />}>
						<Route path='settings/sold-history' element={<SoldHistoryPage />} />
						<Route path='settings/sold-history/:date' element={<SoldHistoryDayPage />} />
					</Route>
					{/* "Sotilgan tovarlar soni" and "Hodim statistikasi": Super Admin only. */}
					<Route element={<SuperAdminRoute />}>
						<Route path='settings/employee-statistics' element={<EmployeeStatisticsPage />} />
						<Route path='settings/sold-products' element={<SoldProductsPage />} />
						<Route path='settings/sold-products/:date' element={<SoldProductsDayPage />} />
					</Route>
					<Route element={<BrokenClaimsRoute />}>
						<Route path='customer-order-history/broken-claims/:id' element={<BrokenClaimDetailPage />} />
					</Route>
					<Route path='customer-order-history/:id' element={<OrderAccountHistoryDetailPage />} />
					<Route path='customer-order-history/:id/edit' element={<OrderAccountHistoryEditPage />} />
					<Route element={<OrderAndDebtRoute />}>
						<Route path='order-and-debt' element={<OrderAndDebtPage />} />
					</Route>
					<Route path='vozvrat' element={<VozvratPage />} />
					<Route path='vozvrat-order-history' element={<VozvratOrderHistoryPage />} />
					<Route path='vozvrat-order-history/:id' element={<VozvratOrderHistoryDetailPage />} />
					<Route path='vozvrat-order-history/:id/edit' element={<VozvratOrderHistoryEditPage />} />
					{/* Only creating is restricted: the history, detail and print stay open to every role. */}
					<Route element={<WarehouseTransferRoute />}>
						<Route path='warehouse-transfer' element={<WarehouseTransferPage />} />
					</Route>
					<Route path='warehouse-transfer/history' element={<WarehouseTransferHistoryPage />} />
					<Route path='warehouse-transfer/:id' element={<WarehouseTransferDetailPage />} />
					<Route path='warehouse-transfer/:id/edit' element={<WarehouseTransferEditPage />} />

					<Route element={<ClientDebtorRoute />}>
						<Route path='settings/debtors' element={<ClientDebtorPage />} />
					</Route>
					{/* "Kassa": Super Admin + Admin with `is_kassa` (cancelling a closing is Super Admin only, checked on the page). */}
					<Route element={<KassaRoute />}>
						<Route path='kassa' element={<Navigate to='/kassa/current' replace />} />
						<Route path='kassa/overview' element={<KassaOverviewPage />} />
						<Route path='kassa/current' element={<KassaCurrentPage />} />
						<Route path='kassa/movements' element={<KassaMovementsPage />} />
						<Route path='kassa/close' element={<KassaClosePage />} />
						<Route path='kassa/closings' element={<KassaClosingsPage />} />
						<Route path='kassa/closings/:id' element={<KassaClosingDetailPage />} />
					</Route>
					<Route element={<MyDebtRoute />}>
						<Route path='my-debts' element={<MyDebtPage />} />
						<Route path='my-debts/:id' element={<MyDebtDetailPage />} />
					</Route>
					<Route element={<ConsignorRoute />}>
						<Route path='system/consignors' element={<ConsignorPage />} />
					</Route>

					{/* "Hodimlar": Super Admin, Admin and Sklad Manager; the page shows each role only its own tabs. */}
					<Route element={<UsersRoute />}>
						<Route path='system/users' element={<UserPage />} />
						<Route path='system/users/:id/payroll' element={<UserPayrollPage />} />
					</Route>

					{/* One employee, read-only. Open to every role: the page hides what a role may not see, the API answers 404. */}
					<Route path='system/users/:id' element={<UserDetailPage />} />

					{/* System management ("Tizim boshqaruvi") is Super Admin only. */}
					<Route element={<SuperAdminRoute />}>
						{/* "Do'kon kartalari": Super Admin only. */}
						<Route element={<PaymentCardsRoute />}>
							<Route path='system/payment-cards' element={<PaymentCardPage />} />
							<Route path='system/payment-cards/:id/payments' element={<PaymentCardPaymentsPage />} />
						</Route>
						<Route path='system/companies' element={<CompanyPage />} />
						<Route path='system/companies/create' element={<CompanyFormPage mode='create' />} />
						<Route path='system/companies/:id/edit' element={<CompanyFormPage mode='edit' />} />
						<Route path='system/about/edit' element={<CompanyFormPage mode='about' />} />
						<Route path='system/locations' element={<LocationPage />} />
						<Route path='system/sklad-types' element={<SkladTypePage />} />
						<Route path='system/countries' element={<CountryPage />} />
						<Route element={<LogistikaRoute />}>
							<Route path='system/logistics-companies' element={<Navigate to='/logistics/firms' replace />} />
							<Route path='system/logistics-warehouses' element={<Navigate to='/logistics/firms' replace />} />
						</Route>
					</Route>
					<Route element={<WarehousePricesRoute />}>
						<Route path='warehouse-prices' element={<WarehousePage />} />
					</Route>
					<Route element={<SuperAdminRoute />}>
						<Route path='warehouse-prices/create' element={<WarehouseFormPage mode='create' />} />
						<Route path='warehouse-prices/:id/edit' element={<WarehouseFormPage mode='edit' />} />
					</Route>
					<Route path='system/expenses' element={<ExpensePage />} />
					<Route path='system/about' element={<AboutPage />} />
					<Route path='system/event-log' element={<CompanyEventLogPage />} />
					<Route element={<ClientsRoute />}>
						<Route path='settings/clients' element={<ClientPage />} />
					</Route>
					<Route path='telegram-broadcast' element={<TelegramBroadcastPage />} />
					<Route path='telegram-broadcast/create' element={<TelegramBroadcastCreatePage />} />
					<Route path='telegram-broadcast/:id' element={<TelegramBroadcastDetailPage />} />
				</Route>
			</Route>
		</Routes>
	);
}
