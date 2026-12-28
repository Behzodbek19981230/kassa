import {
	EMPLOYEE_ROLE,
	isSystemUser,
	type EmployeeRoleKey,
	type User,
	type UserListParams,
} from '@/services/user/user.types';

/** The "Hodimlar" page's tabs, in display order; the active one lives in the URL (`?tab=`). */
export const USER_TABS = ['system', 'store', 'sklad', 'archive'] as const;
export type UserTab = (typeof USER_TABS)[number];

export const USER_TAB_CONFIG: Record<
	UserTab,
	{
		label: string;
		/** What the tab's list asks `GET /user/` for. */
		params: UserListParams;
		/** Tab 2 / Tab 3 add account-only employees with this role; the form sends it itself. */
		employeeRole?: EmployeeRoleKey;
	}
> = {
	system: { label: 'Tizim foydalanuvchilari', params: { is_system_user: true, is_active: true } },
	store: {
		label: "Oddiy Do'kon Hodim",
		params: { role_key: EMPLOYEE_ROLE.STORE, is_active: true },
		employeeRole: EMPLOYEE_ROLE.STORE,
	},
	sklad: {
		label: 'Oddiy Sklad Hodim',
		params: { role_key: EMPLOYEE_ROLE.SKLAD, is_active: true },
		employeeRole: EMPLOYEE_ROLE.SKLAD,
	},
	archive: { label: 'Arxiv hodimlar', params: { is_active: false } },
};

export function isUserTab(value: string | null): value is UserTab {
	return (USER_TABS as readonly string[]).includes(value ?? '');
}

/** The tab a user is listed in. */
export function getUserTab(user: Pick<User, 'is_active' | 'is_system_user' | 'role_key'>): UserTab {
	if (!user.is_active) return 'archive';
	if (isSystemUser(user)) return 'system';
	return user.role_key === EMPLOYEE_ROLE.STORE ? 'store' : 'sklad';
}
