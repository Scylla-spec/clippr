import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Scissors,
  UserPlus,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  formatDateInHarare,
  formatTimeInHarare,
  getHarareGreeting,
  toHarareDateString,
} from '@/lib/dates'
import { useAuth } from '@/features/auth/useAuth'
import { StatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ErrorMessage } from '@/components/ui/ErrorMessage'
import { BarberLiveCard } from '@/features/admin/BarberLiveCard'
import { useBarbers } from '@/features/barbers/useBarbers'
import { supabase } from '@/lib/supabase'
import type { TodayQueueRow } from '@/lib/database.types'
import { calculateDashboardMetrics } from './dashboardMetrics'

const METRIC_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const METRIC_ITEMS: ReadonlyArray<{
  key: 'queue' | 'inChair' | 'done' | 'revenue'
  label: string
  Icon: LucideIcon
}> = [
  { key: 'queue', label: 'Queue', Icon: Users },
  { key: 'inChair', label: 'In chair', Icon: Scissors },
  { key: 'done', label: 'Done', Icon: CheckCircle2 },
  { key: 'revenue', label: 'Revenue', Icon: Wallet },
]

const QUICK_ACTIONS: ReadonlyArray<{
  label: string
  to: string
  Icon: LucideIcon
  state?: { openBookingForm: 'walk_in' | 'appointment' }
}> = [
  {
    label: 'Add Walk-in',
    to: '/admin/walk-ins',
    Icon: UserPlus,
    state: { openBookingForm: 'walk_in' },
  },
  {
    label: 'Book Appointment',
    to: '/admin/appointments',
    Icon: CalendarPlus,
    state: { openBookingForm: 'appointment' },
  },
  { label: 'View Customers', to: '/admin/customers', Icon: Users },
  { label: 'Manage Services', to: '/admin/services', Icon: BriefcaseBusiness },
]

function MetricSkeleton() {
  return (
    <div
      aria-label="Loading today’s metrics"
      className="h-[88px] animate-pulse rounded-ui-lg bg-surface lg:h-[104px]"
    />
  )
}

function BarberSkeleton() {
  return (
    <div
      aria-label="Loading barber queue"
      className="h-36 animate-pulse rounded-ui-lg bg-page"
    />
  )
}

function MetricCardWave() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 72"
      preserveAspectRatio="none"
      className="pointer-events-none absolute bottom-0 right-0 h-14 w-3/4 text-brand-500/[0.08] dark:text-brand-400/[0.12]"
    >
      <path d="M0 72C48 72 78 18 142 32C184 41 200 18 220 6V72H0Z" fill="currentColor" />
    </svg>
  )
}

function BarberPoleEdge({ side }: { side: 'left' | 'right' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-4 hidden w-5 opacity-[0.12] lg:block ${
        side === 'left' ? 'left-0 rounded-r-sm' : 'right-0 rounded-l-sm'
      }`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(-45deg, #ef4444 0px, #ef4444 10px, transparent 10px, transparent 22px, #3b82f6 22px, #3b82f6 32px, transparent 32px, transparent 44px)',
      }}
    />
  )
}

export default function AdminDashboardPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const today = toHarareDateString()
  const [now, setNow] = useState(() => Date.now())

  const {
    data: bookings = [],
    isLoading: isLoadingBookings,
    error: bookingsError,
    refetch: refetchBookings,
  } = useQuery({
    queryKey: ['admin-dashboard-today-queue', today],
    queryFn: async (): Promise<TodayQueueRow[]> => {
      const { data, error } = await supabase
        .from('today_queue')
        .select('*')
        .order('queue_bucket', { ascending: true })
        .order('in_service_first', { ascending: true })
        .order('start_time', { ascending: true })

      if (error) throw error
      return data ?? []
    },
    refetchInterval: 30_000,
  })

  const {
    data: barbers,
    isLoading: isLoadingBarbers,
    error: barberError,
    refetch: refetchBarbers,
  } = useBarbers()

  useEffect(() => {
    const channel = supabase
      .channel('admin-home-today-queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-today-queue'] })
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  const activeBarbers = (barbers ?? []).filter((barber) => barber.is_active)
  const metrics = calculateDashboardMetrics(bookings)
  const upcomingAppointments = bookings
    .filter(
      (booking) =>
        booking.source === 'appointment' &&
        (booking.status === 'booked' || booking.status === 'waiting'),
    )
    .sort((left, right) => left.start_time.localeCompare(right.start_time))
    .slice(0, 4)

  const isLoading = isLoadingBookings || isLoadingBarbers
  const error = bookingsError ?? barberError
  const adminName = user?.profile?.full_name?.trim().split(/\s+/)[0] || 'Shop Admin'
  const initials = (user?.profile?.full_name ?? user?.email ?? 'A')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
  const formattedToday = formatDateInHarare(new Date().toISOString())

  return (
    <div className="space-y-4 sm:space-y-5 lg:space-y-6">
      <section
        aria-label="Welcome"
        className="relative overflow-hidden rounded-ui-xl bg-[#1c1c1e] text-white shadow-ui-sm lg:min-h-[188px] lg:rounded-none lg:border-b lg:border-white/10 lg:shadow-none"
      >
        <img
          src="/images/hero-chair.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[right_32%] opacity-80 lg:opacity-100"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, #1c1c1e 0%, #1c1c1e 38%, rgba(28, 28, 30, 0.7) 58%, rgba(28, 28, 30, 0.08) 100%)',
          }}
        />

        <div className="relative z-10 flex items-start justify-between gap-4 px-5 py-5 sm:p-6 lg:mx-auto lg:min-h-[188px] lg:max-w-screen-2xl lg:items-center lg:px-8 lg:py-8">
          <div className="flex min-w-0 items-stretch gap-4">
            <span
              aria-hidden="true"
              className="hidden w-1 shrink-0 rounded-full bg-brand-500 lg:block"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-400">
                Welcome back
              </p>
              <h1 className="mt-1 text-[24px] font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl">
                {getHarareGreeting()}, {adminName}!
              </h1>
              <p className="mt-1 text-xs text-white/75 sm:text-sm">
                Here&apos;s what&apos;s happening at your barbershop today.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 text-xs font-medium backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  Shop Open
                </span>
                <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/10 bg-black/35 px-3 text-xs font-medium backdrop-blur-sm">
                  <CalendarDays className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
                  {formattedToday}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/admin/settings"
            aria-label="Open account settings"
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-on-brand shadow-ui-md transition-colors hover:bg-brand-400 lg:inline-flex"
          >
            {initials}
          </Link>
        </div>
      </section>

      <div className="space-y-4 sm:space-y-5 lg:mx-auto lg:max-w-screen-2xl lg:space-y-6 lg:px-8">
        {error ? (
          <ErrorMessage
            message={error instanceof Error ? error.message : 'Failed to load today’s queue'}
            onRetry={() => {
              if (bookingsError) void refetchBookings()
              if (barberError) void refetchBarbers()
            }}
          />
        ) : null}

        <section
          aria-label="Today’s summary"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4"
          aria-busy={isLoading}
        >
          {isLoading
            ? METRIC_ITEMS.map(({ key }) => <MetricSkeleton key={key} />)
            : METRIC_ITEMS.map(({ key, label, Icon }) => (
                <Card
                  key={key}
                  className="relative flex min-h-[88px] min-w-0 items-center gap-3.5 overflow-hidden px-4 py-4 lg:min-h-[104px] lg:gap-4 lg:px-5"
                >
                  <MetricCardWave />
                  <span className="relative z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-ui-md bg-brand-500/10 text-brand-500 lg:h-12 lg:w-12">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="relative z-10 min-w-0">
                    <p className="truncate text-xs font-medium text-text-muted">{label}</p>
                    <p className="mt-0.5 truncate text-2xl font-bold tabular-nums leading-7 text-text lg:text-3xl">
                      {key === 'revenue' ? METRIC_FORMATTER.format(metrics.revenue) : metrics[key]}
                    </p>
                  </div>
                </Card>
              ))}
        </section>

        <section
          aria-labelledby="admin-barbers-heading"
          aria-live="polite"
          aria-relevant="additions text"
          className="relative overflow-hidden rounded-ui-xl border border-border bg-surface p-4 shadow-ui-sm sm:p-6 lg:px-10"
        >
          <BarberPoleEdge side="left" />
          <BarberPoleEdge side="right" />

          <div className="relative z-10 mb-4 flex items-center justify-between gap-3">
            <h2
              id="admin-barbers-heading"
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-text sm:text-xl"
            >
              <span className="h-3 w-3 rounded-full bg-brand-500" aria-hidden="true" />
              Live Barber Queue
            </h2>
            <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              {activeBarbers.length} active
            </span>
          </div>

          <div className="relative z-10">
            {isLoading ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <BarberSkeleton />
                <BarberSkeleton />
              </div>
            ) : activeBarbers.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center lg:py-10">
                <span className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-brand-100 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
                  <Scissors className="h-9 w-9" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-text">No active barbers</h3>
                <p className="mt-1 max-w-sm text-sm text-text-muted">
                  Activate a barber account to see their live queue here.
                </p>
                <Link
                  to="/admin/barbers"
                  className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-500 px-6 text-sm font-semibold text-on-brand shadow-ui-sm transition-colors hover:bg-brand-600"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Manage Barbers</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {activeBarbers.map((barber) => (
                  <BarberLiveCard key={barber.id} barber={barber} bookings={bookings} now={now} />
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <section
            aria-labelledby="upcoming-appointments-heading"
            className="rounded-ui-xl border border-border bg-surface p-4 shadow-ui-sm sm:p-6 lg:col-span-6 xl:col-span-7"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2
                id="upcoming-appointments-heading"
                className="flex items-center gap-2 text-lg font-bold tracking-tight text-text"
              >
                <CalendarDays className="h-5 w-5 text-brand-500" aria-hidden="true" />
                Upcoming Appointments
              </h2>
              <Link
                to="/admin/appointments"
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-text hover:text-brand-600"
              >
                View all
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {isLoading ? (
              <div className="h-32 animate-pulse rounded-ui-lg bg-page" />
            ) : upcomingAppointments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <CalendarDays className="h-12 w-12 text-text-muted/40" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-text">
                  No upcoming appointments today.
                </p>
                <p className="mt-1 text-xs text-text-muted">Book an appointment to get started.</p>
                <Link
                  to="/admin/appointments"
                  state={{ openBookingForm: 'appointment' }}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-ui-md bg-brand-500 px-5 text-sm font-semibold text-on-brand shadow-ui-sm transition-colors hover:bg-brand-600"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Book Appointment
                </Link>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {upcomingAppointments.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      to="/admin/appointments"
                      className="flex items-center justify-between gap-3 rounded-ui-lg border border-border bg-page/50 px-3.5 py-3 transition-colors hover:border-brand-300 hover:bg-page"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text">
                          {booking.client_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-text-muted">
                          {formatTimeInHarare(booking.start_time)} · {booking.service_name} ·{' '}
                          {booking.barber_name}
                        </p>
                      </div>
                      <StatusBadge status={booking.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="quick-actions-heading"
            className="rounded-ui-xl border border-border bg-surface p-4 shadow-ui-sm sm:p-6 lg:col-span-6 xl:col-span-5"
          >
            <h2
              id="quick-actions-heading"
              className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight text-text"
            >
              <Zap className="h-5 w-5 text-brand-500" aria-hidden="true" />
              Quick Actions
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {QUICK_ACTIONS.map(({ label, to, Icon, state }) => (
                <Link
                  key={label}
                  to={to}
                  state={state}
                  className="group flex min-h-[68px] items-center gap-3 rounded-ui-lg border border-border bg-page/40 px-3.5 py-3 transition-colors hover:border-brand-300 hover:bg-page"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-ui-md bg-brand-100 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">
                    {label}
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
