import type { ReactNode } from 'react';

export type SidebarIcon =
	| 'dashboard'
	| 'boxes'
	| 'cart'
	| 'catalog'
	| 'history'
	| 'balance-scale'
	| 'chart-pie'
	| 'undo'
	| 'file-invoice'
	| 'tags'
	| 'truck'
	| 'warehouse'
	| 'bookmark'
	| 'cogs'
	| 'layer-group'
	| 'ruler-combined'
	| 'shipping-fast'
	| 'check-circle'
	| 'exclamation-triangle'
	| 'users-cog'
	| 'chart-bar'
	| 'receipt'
	| 'building'
	| 'info-circle'
	| 'users'
	| 'settings'
	| 'paper-plane'
	| 'globe'
	| 'credit-card'
	| 'cash-register'
	| 'wallet'
	| 'user-tie';

/** Permission flags a menu item's visibility can be gated on; see src/utils/sidebarUtils.ts. */
export interface SidebarMenuPermissions {
	isAdminOrManager: boolean;
	isSuperAdmin: boolean;
	/** Super Admin on a company with is_logistika: "Logistika firmalari". */
	canViewLogistika: boolean;
	/** The "Logistika" menu: every role except Sotuvchi, on a company with is_logistika. */
	canViewLogistics: boolean;
	/** Admin gets "Mahsulot toifalari" under "Sozlamalar" (Super Admin has it under "Tizim boshqaruvi"). */
	isAdmin: boolean;
	canManageConsignor: boolean;
	isSkladManager: boolean;
	/** Sklad Manager and Manager get "Yuk jo'natuvchilar" as a top-level menu item (Super Admin has it under "Tizim boshqaruvi"). */
	hasTopLevelConsignorMenu: boolean;
	canManageWarehouse: boolean;
	canViewWarehousePrices: boolean;
	canImport: boolean;
	canViewWarehouseProducts: boolean;
	canManageOrderCart: boolean;
	canViewDebtRepaymentDrafts: boolean;
	canViewWarehouseReport: boolean;
	canViewClients: boolean;
	canViewOrderAndDebt: boolean;
	canViewMyDebts: boolean;
	canViewClientDebtors: boolean;
	canViewSoldHistory: boolean;
	/** Admin and Sklad Manager get "Hodimlar" as a top-level menu item (Super Admin has it under "Tizim boshqaruvi"). */
	hasTopLevelUsersMenu: boolean;
	/** "Katalog" menu (TEMP: is_staff only). */
	canViewCatalog: boolean;
	/** "Kassa" menu: Super Admin + Admin with `is_kassa`. */
	canViewKassa: boolean;
	/** "Kassa > Umumiy holat" and the kassa type switcher: Super Admin + Admin. */
	canViewAllKassaTypes: boolean;
	/** "Do'kon kartalari": Super Admin only. */
	canViewPaymentCards: boolean;
	/** True for the Manager role, which only gets a trimmed-down "Tizim boshqaruvi"/"Sozlamalar". */
	isManager: boolean;
	isNotManager: boolean;
}

export interface SidebarMenuItem {
	id: string;
	type?: 'header';
	label: string;
	icon?: SidebarIcon;
	path?: string;
	badge?: string;
	tag?: string;
	children?: SidebarMenuItem[];
	/** If set, the item (and its children) is hidden unless this permission flag is true. */
	requiredPermission?: keyof SidebarMenuPermissions;
}

export interface TableRow {
	engine: string;
	browser: string;
	platform: string;
	version: string;
	grade: string;
}

export interface AdvancedTableRow {
	id: number;
	name: string;
	position: string;
	office: string;
	age: number;
	startDate: string;
	salary: string;
	status: 'Active' | 'Inactive';
	notes: string;
}

export interface PanelProps {
	title: ReactNode;
	children: ReactNode;
	actions?: ReactNode;
	toolbar?: ReactNode;
	footer?: ReactNode;
	className?: string;
	bodyClassName?: string;
	headerClassName?: string;
	onExpand?: () => void;
	onReload?: () => void;
	onCollapse?: () => void;
	onRemove?: () => void;
}

