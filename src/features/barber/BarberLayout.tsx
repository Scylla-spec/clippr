import { Outlet, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/features/auth/useAuth'
import { Button } from '@/components/ui/Button'
import { AnimatedInfinity } from '@/components/brand/AnimatedInfinity'
import { Logo } from '@/components/brand/Logo'
import { useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { BottomNav } from './BottomNav'
import { LogOut } from 'lucide-react'

export default function BarberLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async () => {
    setIsSigningOut(true)
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <AppShell
      mainClassName="mx-auto w-full max-w-5xl p-4 pb-[calc(56px+env(safe-area-inset-bottom)+1.5rem)] sm:p-6 lg:pb-8"
      header={
        <header className="sticky top-0 z-30 border-b border-white/10 bg-sidebar text-white">
          <div className="mx-auto flex min-h-14 max-w-5xl items-center gap-3 px-4 pt-[env(safe-area-inset-top)] sm:px-6 lg:hidden">
            <AnimatedInfinity size={40} animate={false} />
            <span className="truncate text-sm font-semibold">Infinity Barbers</span>
          </div>
          <div className="mx-auto hidden min-h-[58px] max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:flex">
            <Link
              to="/barber/dashboard"
              aria-label="Infinity Barbers queue"
              className="flex items-center gap-3 rounded-ui-md"
            >
              <Logo size={24} showWordmark textClassName="text-white" />
              <span className="rounded-ui-sm bg-sidebar-hover px-2 py-1 text-xs font-semibold uppercase tracking-wider text-brand-300">
                Barber
              </span>
            </Link>

            <div className="flex items-center gap-4">
              <span className="hidden text-sm font-semibold text-white sm:inline">
                {user?.profile?.full_name ?? 'Barber'}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleSignOut()}
                isLoading={isSigningOut}
                className="gap-2 border-l border-white/10 pl-4 text-xs font-medium text-sidebar-text hover:border-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>
        </header>
      }
      bottomNavigation={<BottomNav />}
    >
      <Outlet />
    </AppShell>
  )
}
