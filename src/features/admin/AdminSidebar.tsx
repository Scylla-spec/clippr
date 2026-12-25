import {
  BriefcaseBusiness,
  CalendarDays,
  ChartColumn,
  Download,
  House,
  LogOut,
  Settings,
  UserCog,
  UserRound,
  Users,
  WalletCards,
  TrendingUp,
  TrendingDown,
  List,
  type LucideIcon,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import toast from 'react-hot-toast'
import { InfinityMark } from '@/components/brand/Logo'
import { usePwaInstall } from '@/features/pwa/usePwaInstall'
import { cn } from '@/lib/utils'

interface AdminSidebarProps {
  onSignOut: () => void
  isSigningOut: boolean
}

interface AdminNavItem {
  label: string
  to: string
  Icon: LucideIcon
}

const primaryNavigation: AdminNavItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard', Icon: House },
  { label: 'Appointments', to: '/admin/appointments', Icon: CalendarDays },
  { label: 'Walk-ins', to: '/admin/walk-ins', Icon: UserRound },
  { label: 'Customers', to: '/admin/customers', Icon: Users },
  { label: 'Team', to: '/admin/barbers', Icon: UserCog },
  { label: 'Services', to: '/admin/services', Icon: BriefcaseBusiness },
  { label: 'Reports', to: '/admin/reports', Icon: ChartColumn },
]

const financeNavigation: AdminNavItem[] = [
  { label: 'Finance Overview', to: '/admin/finance', Icon: WalletCards },
  { label: 'Income', to: '/admin/finance/income', Icon: TrendingUp },
  { label: 'Expenses', to: '/admin/finance/expenses', Icon: TrendingDown },
  { label: 'Transactions', to: '/admin/finance/transactions', Icon: List },
]

const secondaryNavigation: AdminNavItem[] = [
  { label: 'Settings', to: '/admin/settings', Icon: Settings },
]

function NavigationLink({ item }: { item: AdminNavItem }) {
  return (
    <NavLink
      to={item.to}
      end
      aria-label={item.label}
      className={({ isActive }) =>
        cn(
          'group flex min-h-12 w-full items-center gap-3 rounded-ui-md px-3 text-left text-sm font-medium transition-colors',
          isActive
            ? 'bg-brand-500 text-on-brand'
            : 'text-sidebar-text hover:bg-sidebar-hover hover:text-white',
        )
      }
    >
      <item.Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  )
}

export function AdminSidebar({ onSignOut, isSigningOut }: AdminSidebarProps) {
  const { isInstallable, isInstalled, isIosSafari, installApp } = usePwaInstall()

  const handleInstallClick = async () => {
    if (isInstallable) {
      const installed = await installApp()
      if (!installed) {
        toast('Installation was cancelled. You can install later from your browser menu.')
      }
      return
    }

    toast(
      isInstalled
        ? 'Infinity Barbers is already installed on this device.'
        : isIosSafari
          ? 'In Safari, tap Share, then Add to Home Screen.'
          : 'Open your browser menu and choose Install app.',
    )
  }

  return (
    <aside
      aria-label="Admin sidebar"
      className="fixed inset-y-0 left-0 z-40 hidden h-full w-64 flex-col overflow-y-auto border-r border-white/5 bg-sidebar text-white lg:flex"
    >
      <div className="flex min-h-28 items-center justify-center px-4">
        <div className="flex flex-col items-center gap-1.5 text-center">
          <InfinityMark className="h-9 w-14 shrink-0 text-brand-500" />
          <div>
            <p className="text-xs font-bold tracking-[0.14em]">INFINITY BARBERS</p>
            <p className="mt-0.5 text-[11px] text-brand-300">Look Good. Feel Great.</p>
          </div>
        </div>
      </div>

      <nav aria-label="Admin navigation" className="flex flex-col gap-1 px-3">
        {primaryNavigation.map((item) => (
          <NavigationLink key={item.label} item={item} />
        ))}
      </nav>

      <div className="mx-4 my-2 border-t border-white/10" />
      <p className="px-6 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-text">
        Finance
      </p>
      <nav aria-label="Finance navigation" className="flex flex-col gap-1 px-3">
        {financeNavigation.map((item) => (
          <NavigationLink key={item.label} item={item} />
        ))}
      </nav>

      <div className="mx-4 my-3 border-t border-white/10" />
      <nav aria-label="Account navigation" className="flex flex-col gap-1 px-3">
        {secondaryNavigation.map((item) => (
          <NavigationLink key={item.label} item={item} />
        ))}
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          aria-label="Install app"
          className="group flex min-h-12 w-full items-center gap-3 rounded-ui-md px-3 text-left text-sm font-medium text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-white"
        >
          <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
        <button
          type="button"
          onClick={onSignOut}
          disabled={isSigningOut}
          aria-label="Sign out"
          className="group flex min-h-12 w-full items-center gap-3 rounded-ui-md px-3 text-left text-sm font-medium text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{isSigningOut ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </nav>

      <div
        aria-hidden="true"
        className="relative mt-auto h-36 overflow-hidden bg-[radial-gradient(ellipse_at_55%_110%,#3b3b40_0%,#1c1c1e_66%)] [@media(max-height:699px)]:hidden"
      >
        <InfinityMark className="absolute bottom-10 left-1/2 h-16 w-28 -translate-x-1/2 text-white/[0.08]" />
        <div className="absolute -bottom-3 -left-8 h-7 w-[150%] rotate-[-17deg] rounded-full border-t-4 border-brand-500 bg-black/30" />
      </div>
    </aside>
  )
}
