import type { ListParams } from '@/services/api/types';

export interface UserRegionDetail {
	id: number;
	name: string;
}

export interface UserDistrictDetail {
	id: number;
	name: string;
}

export interface UserRoleDetail {
	id: number;
	name: string;
	/** Stable role identifier (e.g. 'super_admin'); compare against this, not `name`. */
	key: string;
	sorting?: number;
}

export interface UserCompanyDetail {
	id: number;
	name: string;
	logo: string | null;
	/** false → the company doesn't use Logistika: its menu and the yuan rate are hidden. */
	is_logistika?: boolean;
}

export interface User {
	id: number;
	username: string;
	first_name: string;
	last_name: string;
	second_name: string | null;
	gender: string | null;
	date_of_birthday: string | null;
	phone_number: string;
	email: string;
	/** false → archived ("Arxiv hodimlar" tab). Read-only: it changes only through `archive/` and `restore/`. */
	is_active: boolean;
	/** false for account-only employees (`EMPLOYEE_ROLE`), who have no login. */
	is_system_user?: boolean;
	/** Django `is_staff`: features still under test (Katalog, Hodimlar tabs 2–4) are shown only to these users. */
	is_staff?: boolean;
	/** Whether the user works the kassa: only then do they see the "Kassa" menu and may close, print or export it. */
	is_kassa?: boolean;
	/**
	 * May sell below the stock's worker price. On `/user-info/` the role is already taken into account;
	 * on `/user/` it is the saved flag, which only a Super Admin may change.
	 */
	can_sell_below_worker_price?: boolean;
	date_joined: string;
	role: number | null;
	roles?: UserRoleDetail | null;
	/** Same as `roles.key`. The `role` id differs between servers, so compare this instead. */
	role_key?: string | null;
	/** System users only (1–3); null for an account-only employee. */
	type: number | null;
	type_name?: string | null;
	region: number | null;
	region_detail?: UserRegionDetail | null;
	district: number | null;
	district_detail?: UserDistrictDetail | null;
	trade_company?: number | null;
	trade_company_detail?: UserCompanyDetail | null;
	current_company?: number | null;
	current_company_detail?: UserCompanyDetail | null;
	companies: number[];
	companies_detail?: UserCompanyDetail[];
	address: string | null;
	/** "AA" + "1234567"; both null when not set, or when the viewer may not manage this user. */
	passport_seria?: string | null;
	passport_number?: string | null;
	avatar: string | null;
	is_login_blocked: boolean;
	login_blocked_at?: string | null;
	failed_login_attempts?: number;
	is_send_bot: boolean;
	/** Sent only to whoever manages this user and to the user themselves; null for everyone else. */
	telegram_connect_code: string | null;
	telegram_id: string | number | null;
	/** Monthly salary in dollars (`"600.00"`). Change it through `POST /payroll/rate/update/` so history is kept. */
	oylik_dollar?: string;
	/** Monthly salary in so'm (`"2500000.00"`). */
	oylik_som?: string;
	/** Sklad turlari (TypeSklad, many-to-many). Ids, or `{ id, name }` objects when the backend expands them. */
	type_sklads?: (number | UserTypeSkladDetail)[];
	type_sklads_detail?: UserTypeSkladDetail[];
}

export interface UserTypeSkladDetail {
	id: number;
	name: string;
}

/** The user's sklad type ids, whether `type_sklads` holds ids or expanded objects. */
export function getUserTypeSkladIds(user: Pick<User, 'type_sklads'>): number[] {
	return (user.type_sklads ?? []).map((t) => (typeof t === 'number' ? t : t.id));
}

/** Current month's salary status across employees, sent alongside `GET /user/`. */
export interface UserPayrollSummary {
	year: number;
	month: number;
	total_employees: number;
	fully_paid: number;
	partially_paid: number;
	unpaid: number;
}

export interface UserTelegramBotRegisterPayload {
	is_send_bot: boolean;
}

export interface UserPayload {
	username: string;
	first_name: string;
	last_name: string;
	second_name: string;
	gender: string;
	date_of_birthday: string;
	phone_number: string;
	email: string;
	region: number;
	district: number;
	role: number;
	/** Required for a system user (1–3; the backend answers 400 without it); undefined → left out. */
	type?: number | null;
	trade_company?: number;
	current_company?: number;
	companies: number[];
	/** Omit to leave the user's sklad types untouched (the field isn't appended to the form data). */
	type_sklads?: number[];
	address: string;
	/** Sent together: both filled, or both empty to clear. Omit both to leave them untouched. */
	passport_seria?: string;
	passport_number?: string;
	password?: string;
	/** Only sent when creating a user; later changes go through the payroll rate endpoint. */
	oylik_dollar?: string;
	oylik_som?: string;
	/** Edit only: blocks / unblocks the user. Always sent on a full update so the saved value isn't reset. */
	is_login_blocked?: boolean;
	/** Super Admin only, and only for the roles that may have it; omit to keep the saved value. */
	can_sell_below_worker_price?: boolean;
}

/**
 * An account-only employee (Tab 2 / Tab 3): no login, so no `username`, `password` or `type` —
 * the backend generates the username and answers 400 if a password, a type or a system role is sent.
 */
export interface EmployeePayload {
	/** Create only: the tab decides it. */
	role_key?: EmployeeRoleKey;
	first_name: string;
	last_name: string;
	second_name: string;
	phone_number: string;
	/** Optional fields: an empty string / null clears them. */
	gender: string;
	date_of_birthday: string;
	region: number | null;
	district: number | null;
	address: string;
	/** Sent together: both filled, or both empty to clear. Omit both to leave them untouched. */
	passport_seria?: string;
	passport_number?: string;
	/** Create only; later changes go through the payroll rate endpoint. */
	oylik_dollar?: string;
	oylik_som?: string;
	/** Edit only: blocks / unblocks the employee. */
	is_login_blocked?: boolean;
}

export interface UserListParams extends ListParams {
	is_login_blocked?: boolean;
	/** true → users who log in (Tab 1); false → account-only employees (Tab 2 + 3). */
	is_system_user?: boolean;
	/** false → the archive (Tab 4). */
	is_active?: boolean;
	/** System users of one type (1–3). */
	type?: number;
	/** One role key, or several comma-separated. */
	role_key?: string;
}

/** Users who can appear as the author of a record (history filters, name lookups); archived ones only reach Super Admin. */
export const SYSTEM_USER_PARAMS = { is_system_user: true } as const satisfies UserListParams;
/** Users who can be picked for something new (dropdowns): active system users. Open to every role. */
export const ACTIVE_SYSTEM_USER_PARAMS = { is_system_user: true, is_active: true } as const satisfies UserListParams;

// users_user.type — hodim turi (role'dan alohida).
export const USER_TYPE = {
	STORE_SELLER: 1,
	SKLAD_SELLER: 2,
	DELIVERY_SELLER: 3,
} as const;

/** Roles of account-only employees: they don't log in, but orders and transfers can be assigned to them. */
export const EMPLOYEE_ROLE = {
	/** "Oddiy Do'kon Hodim", Tab 2. */
	STORE: 'oddiy_dokon_hodim',
	/** "Oddiy Sklad Hodim", Tab 3. */
	SKLAD: 'oddiy_sklad_hodim',
} as const;

export type EmployeeRoleKey = (typeof EMPLOYEE_ROLE)[keyof typeof EMPLOYEE_ROLE];

export const EMPLOYEE_ROLE_LABELS: Record<EmployeeRoleKey, string> = {
	[EMPLOYEE_ROLE.STORE]: "Oddiy Do'kon Hodim",
	[EMPLOYEE_ROLE.SKLAD]: 'Oddiy Sklad Hodim',
};

export function isEmployeeRole(roleKey: string | null | undefined): roleKey is EmployeeRoleKey {
	return roleKey === EMPLOYEE_ROLE.STORE || roleKey === EMPLOYEE_ROLE.SKLAD;
}

/** Whether the user logs in (Tab 1) rather than being an account-only employee (Tab 2 / 3). */
export function isSystemUser(user: Pick<User, 'role_key' | 'is_system_user'>) {
	return user.is_system_user ?? !isEmployeeRole(user.role_key);
}

/** Types a system user (Tab 1) must have one of; it also picks the user's kassa. */
export const USER_TYPE_OPTIONS = [
	{ value: String(USER_TYPE.STORE_SELLER), label: "Do'kon sotuvchisi" },
	{ value: String(USER_TYPE.SKLAD_SELLER), label: 'Sklad sotuvchisi' },
	{ value: String(USER_TYPE.DELIVERY_SELLER), label: 'Dastavka sotuvchisi' },
];

export const USER_TYPE_LABELS: Record<number, string> = Object.fromEntries(
	USER_TYPE_OPTIONS.map((o) => [Number(o.value), o.label]),
);

/** "Familiya Ism Otasining ismi", without the empty parts. */
export function userFullNameWithPatronymic(user: Pick<User, 'first_name' | 'last_name' | 'second_name'>) {
	return [user.last_name, user.first_name, user.second_name].filter(Boolean).join(' ');
}

/** "Familiya Ism", or the login when both are empty. */
export function userFullName(user: Pick<User, 'first_name' | 'last_name' | 'username'>) {
	return `${user.last_name ?? ''} ${user.first_name ?? ''}`.trim() || user.username;
}
