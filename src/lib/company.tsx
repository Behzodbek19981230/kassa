import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useExchangeRateQuery } from '@/services/exchange-rate/exchange-rate.queries';
import type { ExchangeRateItem } from '@/services/exchange-rate/exchange-rate.types';
import { useYuanExchangeRateQuery } from '@/services/yuan-exchange-rate/yuan-exchange-rate.queries';
import type { YuanExchangeRateItem } from '@/services/yuan-exchange-rate/yuan-exchange-rate.types';
import { useCompanyQuery } from '@/services/company/company.queries';
import { useUpdateUserMutation, useUserInfoQuery } from '@/services/user/user.queries';
import { getUserTypeSkladIds, type UserPayload } from '@/services/user/user.types';
import { ROLE } from '@/lib/permissions';

export interface CompanyOption {
	id: number;
	name: string;
	logo?: string | null;
}

interface CompanyContextValue {
	companyId: number | null;
	setCompanyId: (id: number) => Promise<void>;
	companies: CompanyOption[];
	isSuperAdmin: boolean;
	isManager: boolean;
	/** Super Admin or Manager: may be browsing another company's data (read-only there). */
	isAdminOrManager: boolean;

	/** The company the current user actually belongs to (their own trade_company). */
	ownCompanyId: number | null;
	/** Detail (name/logo) of the user's own trade_company, for display purposes. */
	ownCompany: CompanyOption | null;
	/** Whether the company selector should be shown in the UI. */
	showCompanySelect: boolean;
	/** Whether POST/PUT/PATCH/DELETE actions are allowed for the currently selected company. */
	canWrite: boolean;
	/** Today's exchange rate record for the current company, or null if none has been set yet. */
	exchangeRate: ExchangeRateItem | null;
	/** Whether today's exchange rate has been confirmed (set) for the current company. */
	isExchangeRateSet: boolean;
	/** Today's yuan exchange rate record for the current company, or null if none has been set yet. */
	yuanExchangeRate: YuanExchangeRateItem | null;
	/** Whether today's yuan rate is set — only gates the Logistika pages, not the rest of the app. */
	isYuanExchangeRateSet: boolean;
	/** Whether the current company uses Logistika (company.is_logistika); when false the Logistika menu/pages and the yuan rate are hidden. */
	isLogistika: boolean;
	/** True while is_logistika is still being fetched (isLogistika is false meanwhile). */
	isLogistikaLoading: boolean;
}

const CompanyContext = createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children }: { children: ReactNode }) {
	const { data: userInfo } = useUserInfoQuery();
	const isSuperAdmin = userInfo?.roles?.key === ROLE.SUPER_ADMIN;
	const isManager = userInfo?.roles?.key === ROLE.MANAGER;
	const isAdminOrManager = isSuperAdmin || isManager;

	const companies: CompanyOption[] = useMemo(() => {
		return (userInfo?.companies_detail ?? []).map((c) => ({ id: c.id, name: c.name, logo: c.logo }));
	}, [userInfo]);

	const ownCompanyId =
		userInfo?.trade_company ?? userInfo?.companies_detail?.[0]?.id ?? userInfo?.companies?.[0] ?? null;
	const tradeCompanyDetail = userInfo?.trade_company_detail;
	const ownCompany: CompanyOption | null = useMemo(() => {
		if (!tradeCompanyDetail) return null;
		return { id: tradeCompanyDetail.id, name: tradeCompanyDetail.name, logo: tradeCompanyDetail.logo };
	}, [tradeCompanyDetail]);

	// current_company tracks the header dropdown's selection and can differ from the
	// user's own trade_company (see setCompanyId below); it falls back to trade_company
	// when the user hasn't browsed to a different company.
	const companyId = userInfo?.current_company ?? ownCompanyId ?? companies[0]?.id ?? null;

	const updateUserMutation = useUpdateUserMutation();

	const setCompanyId = async (id: number) => {
		if (id === companyId) return;

		if (isAdminOrManager && userInfo) {
			const { region, district, role } = userInfo;
			if (role == null) {
				throw new Error("Foydalanuvchi ma'lumotlari to'liq emas: viloyat, tuman yoki rol tanlanmagan");
			}
			const payload: UserPayload = {
				username: userInfo.username,
				first_name: userInfo.first_name,
				last_name: userInfo.last_name,
				second_name: userInfo.second_name ?? '',
				gender: userInfo.gender ?? '',
				date_of_birthday: userInfo.date_of_birthday ?? '',
				phone_number: userInfo.phone_number,
				email: userInfo.email,
				region: region || 0,
				district: district || 0,
				role: role,
				type: userInfo.type ?? undefined,
				trade_company: userInfo.trade_company ?? undefined,
				current_company: id,
				companies: userInfo.companies,
				// Keep the user's sklad types on this full update (PUT) so switching company doesn't clear them.
				type_sklads: userInfo.type_sklads ? getUserTypeSkladIds(userInfo) : undefined,
				address: userInfo.address ?? '',
			};
			await updateUserMutation.mutateAsync({ id: userInfo.id, payload });
		}

		window.location.reload();
	};

	const showCompanySelect = isSuperAdmin;

	const { data: exchangeRate, isLoading: isExchangeRateLoading } = useExchangeRateQuery(companyId);
	// The lock applies to everyone, including Super Admin/Manager — they fix it via the
	// header's rate-edit button, which stays reachable regardless (see Header.tsx). While the
	// initial fetch is in flight (or companyId itself hasn't resolved from userInfo yet,
	// which leaves the query disabled rather than loading), don't lock the UI on a guess —
	// wait for a real answer.
	const isExchangeRateSet = companyId == null || isExchangeRateLoading || exchangeRate?.status === true;

	// is_logistika of the current company: taken from userInfo's company details when the backend
	// sends it there, otherwise from the company itself (skipped for Sotuvchi, who has no Logistika menu).
	const isLogistikaFromUser = [userInfo?.current_company_detail, userInfo?.trade_company_detail, ...(userInfo?.companies_detail ?? [])]
		.find((c) => c != null && c.id === companyId)?.is_logistika;
	const roleKey = userInfo?.roles?.key;
	const needsCompanyFetch =
		roleKey != null && roleKey !== ROLE.SOTUVCHI && companyId != null && isLogistikaFromUser === undefined;
	const { data: companyDetail, isLoading: isCompanyDetailLoading } = useCompanyQuery(needsCompanyFetch ? companyId : null);
	// Hidden until known (so the menu doesn't flash), and only an explicit false hides it.
	const isLogistikaLoading = isLogistikaFromUser === undefined && needsCompanyFetch && isCompanyDetailLoading;
	const isLogistika = isLogistikaFromUser ?? (isLogistikaLoading ? false : companyDetail?.is_logistika !== false);

	// No yuan rate for a company without Logistika — the query stays disabled, so nothing is locked on it.
	const { data: yuanExchangeRate, isLoading: isYuanExchangeRateLoading } = useYuanExchangeRateQuery(
		isLogistika ? companyId : null,
	);
	const isYuanExchangeRateSet =
		!isLogistika || companyId == null || isYuanExchangeRateLoading || yuanExchangeRate?.status === true;

	const canWrite = (!isAdminOrManager || companyId === ownCompanyId) && isExchangeRateSet;

	const value = useMemo(
		() => ({
			companyId,
			setCompanyId,
			companies,
			isSuperAdmin,
			isManager,
			isAdminOrManager,
			ownCompanyId,
			ownCompany,
			showCompanySelect,
			canWrite,
			exchangeRate: exchangeRate ?? null,
			isExchangeRateSet,
			yuanExchangeRate: yuanExchangeRate ?? null,
			isYuanExchangeRateSet,
			isLogistika,
			isLogistikaLoading,
		}),
		[
			companyId,
			companies,
			isSuperAdmin,
			isManager,
			isAdminOrManager,
			ownCompanyId,
			exchangeRate,
			isExchangeRateSet,
			yuanExchangeRate,
			isYuanExchangeRateSet,
			isLogistika,
			isLogistikaLoading,
			ownCompany,
			showCompanySelect,
			canWrite,
		],
	);

	return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCurrentCompany() {
	const ctx = useContext(CompanyContext);
	if (!ctx) throw new Error('useCurrentCompany must be used within a CompanyProvider');
	return ctx;
}
0;
