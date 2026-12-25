import { useState } from 'react'
import { CalendarDays, Lightbulb, RefreshCw, Scissors } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useBarberQueue } from './useBarberQueue'
import type { TodayQueueRow } from '@/lib/database.types'
import { formatDateInHarare } from '@/lib/dates'
import { getHarareGreeting } from '@/lib/dates'
import { NowServingCard } from './NowServingCard'
import { UpNextCard } from './UpNextCard'
import { UpcomingQueueList } from './UpcomingQueueList'
import { CompletedTodaySection } from './CompletedTodaySection'
import { LiveQueueIndicator } from './LiveQueueIndicator'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorMessage } from '@/components/ui/ErrorMessage'

export default function BarberDashboardPage() {
  const { user } = useAuth()
  const {
    data: queue,
    isLoading,
    error,
    refetch,
    isLiveConnected,
    lastAnnouncement,
    updateStatus,
    isUpdating,
  } = useBarberQueue()

  const [noShowTarget, setNoShowTarget] = useState<TodayQueueRow | null>(null)

  const todayDisplay = formatDateInHarare(new Date().toISOString())
  const barberName = user?.profile?.full_name?.trim().split(/\s+/)[0] || 'Barber'
  const isOnShift = user?.profile?.is_active ?? true
  const queueCount = (queue?.upNext ? 1 : 0) + (queue?.remaining.length ?? 0)

  const handleStartService = async (booking: TodayQueueRow) => {
    await updateStatus({
      id: booking.id,
      currentStatus: booking.status,
      newStatus: 'in_service',
    })
  }

  const handleCompleteService = async (booking: TodayQueueRow) => {
    await updateStatus({
      id: booking.id,
      currentStatus: booking.status,
      newStatus: 'done',
    })
  }

  const handleConfirmNoShow = async () => {
    if (noShowTarget) {
      await updateStatus({
        id: noShowTarget.id,
        currentStatus: noShowTarget.status,
        newStatus: 'no_show',
      })
      setNoShowTarget(null)
    }
  }

  const hasAnyBookings =
    Boolean(queue?.nowServing) ||
    Boolean(queue?.upNext) ||
    (queue?.remaining.length ?? 0) > 0 ||
    (queue?.completed.length ?? 0) > 0

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12 sm:space-y-6">
      <section
        aria-label="Welcome"
        className="relative overflow-hidden rounded-ui-xl bg-[radial-gradient(120%_140%_at_100%_0%,rgba(255,138,0,0.55),transparent_55%),linear-gradient(160deg,#2a2a2d,#161618)] px-5 py-5 text-white shadow-ui-sm sm:p-6 lg:hidden"
      >
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand-300">
          Infinity Barbers
        </p>
        <h1 className="mt-1 text-[24px] font-bold leading-tight tracking-tight">
          {getHarareGreeting()},<br />
          {barberName}
        </h1>
        <p className="mt-1 text-sm text-white/75">{todayDisplay}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex min-h-8 items-center gap-2 rounded-full bg-white/10 px-3 text-xs font-medium">
            <span
              className={`h-2 w-2 rounded-full ${isOnShift ? 'bg-emerald-400' : 'bg-slate-400'}`}
              aria-hidden="true"
            />
            {isOnShift ? 'On shift' : 'Off shift'}
          </span>
          <span className="inline-flex min-h-8 items-center rounded-full bg-white/10 px-3 text-xs font-medium">
            {queueCount} {queueCount === 1 ? 'client' : 'clients'} waiting
          </span>
        </div>
      </section>

      <div className="hidden items-start justify-between gap-4 pt-1 lg:flex">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-brand-500 bg-slate-900 text-brand-300 shadow-ui-md">
            <Scissors className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-surface-900 dark:text-white">
              My Chair
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>{todayDisplay}</span>
              <span aria-hidden="true">•</span>
              <span>{user?.profile?.full_name}</span>
            </p>
            <p className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span
                className={`h-2 w-2 rounded-full ${isOnShift ? 'bg-emerald-500' : 'bg-slate-400'}`}
                aria-hidden="true"
              />
              <span className={isOnShift ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                {isOnShift ? 'Available' : 'Off shift'}
              </span>
              <span className="text-slate-400" aria-hidden="true">|</span>
              <span>{isOnShift ? 'Your chair is ready for bookings' : 'Your chair is currently unavailable'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => void refetch()}
            className="flex min-h-11 items-center gap-2 rounded-lg bg-slate-950 px-4 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            Refresh bookings
          </button>
          <LiveQueueIndicator
            isConnected={isLiveConnected}
            lastAnnouncement={lastAnnouncement}
          />
          <button
            type="button"
            onClick={() => void refetch()}
            aria-label="Refresh queue"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-500 shadow-sm hover:bg-brand-50 dark:border-brand-500/30 dark:bg-surface-800"
          >
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">Loading your queue…</p>
        </div>
      ) : error ? (
        <ErrorMessage
          message={error instanceof Error ? error.message : 'Failed to load your queue'}
          onRetry={() => void refetch()}
        />
      ) : !hasAnyBookings ? (
        <>
          <section
            aria-label="Chair status"
            className="relative hidden min-h-[330px] overflow-hidden rounded-ui-xl border border-slate-100 bg-white shadow-ui-sm lg:flex lg:flex-col lg:items-center lg:justify-center lg:text-center"
          >
            <div className="absolute left-0 top-0 h-24 w-24 rounded-br-[96px] bg-gradient-to-br from-brand-500 via-brand-400 to-brand-300" aria-hidden="true" />
            <div className="absolute bottom-0 right-0 h-28 w-28 rounded-tl-[112px] bg-gradient-to-tl from-brand-500 via-brand-400 to-brand-300" aria-hidden="true" />

            <div className="relative z-10 flex max-w-xl flex-col items-center px-8">
              <div className="relative mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-[#fff2dc]">
                <Scissors className="h-16 w-16 text-slate-800" strokeWidth={1.8} aria-hidden="true" />
                <span className="absolute right-1 top-2 h-3 w-3 rounded-full bg-brand-400" aria-hidden="true" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                Your chair is <span className="text-brand-500">clear!</span>
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                No appointments assigned to you today.
                <br />
                When the receptionist assigns a booking or a walk-in arrives,
                <br />
                it will appear here automatically.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-5 flex min-h-11 items-center gap-2 rounded-full border border-brand-500 bg-white px-5 text-sm font-semibold text-brand-600 shadow-sm hover:bg-brand-50"
              >
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Check for updates
              </button>
            </div>
          </section>

          <div className="lg:hidden">
            <EmptyState
              icon={<Scissors className="h-10 w-10" aria-hidden="true" />}
              title="No bookings assigned today"
              description="Your queue is clear. Walk-ins or appointments booked by the receptionist will appear here live."
              action={
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Check for updates
                </button>
              }
            />
          </div>

          <aside className="hidden h-[68px] overflow-hidden rounded-ui-lg lg:grid lg:grid-cols-[240px_1fr]">
            <div className="flex items-center gap-3 bg-slate-900 px-5 text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-brand-400">
                <Lightbulb className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold">Quick Tip</p>
                <p className="text-xs text-slate-400">Stay ready for customers and keep your chair active.</p>
              </div>
            </div>
            <div className="relative flex items-center justify-end overflow-hidden bg-[#fff1df] pr-8">
              <div className="absolute inset-y-0 -left-10 w-28 rounded-r-[80px] bg-[#ffd9a3]" aria-hidden="true" />
              <div className="relative text-right">
                <p className="text-base font-bold tracking-[0.28em] text-slate-800">INFINITY BARBERS</p>
                <p className="mt-1 text-[9px] font-semibold tracking-[0.38em] text-slate-500">LOOK GOOD. FEEL GREAT.</p>
              </div>
            </div>
          </aside>
        </>
      ) : (
        <div className="space-y-5">
          {/* 1. Hero: Now Serving */}
          <section aria-label="Now Serving">
            <NowServingCard
              booking={queue?.nowServing ?? null}
              onComplete={handleCompleteService}
              isUpdating={isUpdating}
            />
          </section>

          {/* 2. Up Next */}
          <section aria-label="Up Next">
            <UpNextCard
              booking={queue?.upNext ?? null}
              hasActiveInService={Boolean(queue?.nowServing)}
              onStartService={handleStartService}
              onNoShow={(b) => setNoShowTarget(b)}
              isUpdating={isUpdating}
            />
          </section>

          {/* 3. Later Today Queue */}
          <section aria-label="Upcoming Queue">
            <UpcomingQueueList
              bookings={queue?.remaining ?? []}
              onNoShow={(b) => setNoShowTarget(b)}
            />
          </section>

          {/* 4. Completed Today */}
          <section aria-label="Completed Today">
            <CompletedTodaySection completed={queue?.completed ?? []} />
          </section>
        </div>
      )}

      {/* No-show Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(noShowTarget)}
        title="Mark as No-show"
        description={`Are you sure you want to mark ${noShowTarget?.client_name} as a no-show? They will be removed from the active queue.`}
        confirmLabel="Confirm No-show"
        variant="danger"
        isLoading={isUpdating}
        onConfirm={handleConfirmNoShow}
        onCancel={() => setNoShowTarget(null)}
      />
    </div>
  )
}
