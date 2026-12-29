import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FaBoxes, FaExclamationCircle, FaUserClock, FaUsers, FaUserShield, FaWarehouse } from 'react-icons/fa';
import { formatNumber } from '@/lib/number';
import { cn } from '@/lib/utils';
import type { DashboardCards, DashboardFirmLoss } from '@/services/dashboard/dashboard.types';

interface Tile {
	key: keyof DashboardCards;
	label: string;
	icon: ReactNode;
	accent: 'theme' | 'red';
	path?: string;
}

const TILES: Tile[] = [
	{ key: 'clients_count', label: 'Mijozlar soni', icon: <FaUsers />, accent: 'theme', path: '/settings/clients' },
	{ key: 'debtor_clients_count', label: 'Qarzdor mijozlar soni', icon: <FaUserClock />, accent: 'red', path: '/settings/debtors' },
	{ key: 'warehouse_items_count', label: 'Ombordagi tovarlar', icon: <FaWarehouse />, accent: 'theme', path: '/warehouse-prices' },
	{ key: 'users_count', label: 'Foydalanuvchilar soni', icon: <FaUserShield />, accent: 'theme', path: '/system/users' },
];

const CURRENT_YEAR = new Date().getFullYear();

const accentClasses = {
	theme: { badge: 'bg-ca-theme/10 text-ca-theme', value: 'text-ca-heading' },
	red: { badge: 'bg-ca-red/10 text-ca-red', value: 'text-ca-red' },
} as const;

interface DashboardStatTilesProps {
	cards?: DashboardCards;
	/** Left out by the backend for anyone but Super Admin. */
	firmLoss?: DashboardFirmLoss;
	isLoading: boolean;
}

export default function DashboardStatTiles({ cards, firmLoss, isLoading }: DashboardStatTilesProps) {
	return (
		<div className='-mx-2.5 flex flex-wrap'>
			{TILES.map((tile) => {
				const accent = accentClasses[tile.accent];
				const value = cards ? formatNumber(cards[tile.key]) : undefined;
				const boxClass = cn(
					'flex h-full items-center gap-3 rounded-[3px] border border-ca-border bg-ca-silver-light p-4',
					tile.path && 'transition-colors hover:border-ca-theme hover:bg-ca-silver',
				);
				const content = (
					<>
						<div
							className={cn(
								'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base',
								accent.badge,
							)}
						>
							{tile.icon}
						</div>
						<div className='min-w-0'>
							<div className='truncate text-[11px] font-medium text-ca-text'>{tile.label}</div>
							<div className={cn('text-2xl font-semibold', accent.value)}>
								{isLoading ? (
									<span className='inline-block h-6 w-14 animate-pulse rounded bg-ca-silver' />
								) : (
									(value ?? '—')
								)}
							</div>
						</div>
					</>
				);
				return (
					<div key={tile.key} className={cn('w-full px-2.5 pb-5 sm:w-1/2', firmLoss ? 'lg:w-1/3 xl:w-1/5' : 'lg:w-1/4')}>
						{tile.path ? (
							<Link to={tile.path} className={boxClass}>
								{content}
							</Link>
						) : (
							<div className={boxClass}>{content}</div>
						)}
					</div>
				);
			})}
			{firmLoss && (
				<div className='w-full px-2.5 pb-5 sm:w-1/2 lg:w-1/3 xl:w-1/5'>
					<div className='flex h-full items-center gap-3 rounded-[3px] border border-ca-red/60 bg-ca-silver-light p-4'>
						<div
							className={cn(
								'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base',
								accentClasses.red.badge,
							)}
						>
							<FaExclamationCircle />
						</div>
						<div className='min-w-0'>
							<div className='truncate text-[11px] font-medium text-ca-text'>Firma zarari, {firmLoss.year}</div>
							<div className={cn('text-2xl font-semibold whitespace-nowrap', accentClasses.red.value)}>
								{formatNumber(firmLoss.total, 2)} $
							</div>
							{firmLoss.year === CURRENT_YEAR && (
								<div className='text-[11px] text-ca-text'>Shu oy {formatNumber(firmLoss.this_month, 2)} $</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
