import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, Navigate } from 'react-router-dom'
import {
  Download,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Smartphone,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'
import { loginSchema, type LoginFormData } from './auth.schema'
import { usePwaInstall } from '@/features/pwa/usePwaInstall'
import { InfinityMark } from '@/components/brand/Logo'

export default function LoginPage() {
  const { signIn, user, isLoading: isAuthLoading } = useAuth()
  const { isInstallable, isInstalled, isIosSafari, installApp } = usePwaInstall()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  // If already logged in, redirect to destination or role default
  if (!isAuthLoading && user?.profile) {
    const from = (location.state as { from?: { pathname?: string } })?.from?.pathname
    if (from && from !== '/login') {
      return <Navigate to={from} replace />
    }
    const defaultRoute = user.profile.role === 'admin' ? '/admin/dashboard' : '/barber/dashboard'
    return <Navigate to={defaultRoute} replace />
  }

  const onSubmit = async (data: LoginFormData) => {
    setFormError(null)
    setIsSubmitting(true)

    try {
      const res = await signIn(data)
      if (res.error) {
        setFormError(res.error)
        toast.error('Authentication failed')
      } else {
        toast.success('Welcome back!')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInstall = async () => {
    if (isInstallable) {
      const installed = await installApp()
      if (!installed) {
        toast('Installation was cancelled. You can install later from your browser menu.')
      }
      return
    }

    toast(
      isIosSafari
        ? 'In Safari, tap Share, then Add to Home Screen.'
        : 'Open your browser menu and choose Install app.',
    )
  }

  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#0e0e10] px-4 py-8 text-white sm:px-6 lg:px-10">
      <img
        src="/images/hero-chair.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55 lg:opacity-95"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(65% 55% at 50% 24%, rgba(255, 138, 0, 0.14), transparent 70%), linear-gradient(90deg, rgba(14, 14, 16, 0.88) 0%, rgba(14, 14, 16, 0.62) 52%, rgba(14, 14, 16, 0.18) 100%)',
        }}
      />

      {/* Subtle desktop left brand watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-10 top-1/2 hidden -translate-y-1/2 select-none flex-col items-center lg:flex xl:left-16"
      >
        <InfinityMark className="h-24 w-44 text-brand-500/20" />
        <p className="mt-4 text-xs font-medium uppercase tracking-[0.38em] text-white/25">
          Look Good. Feel Great.
        </p>
        <span className="mt-3 h-px w-44 bg-gradient-to-r from-transparent via-brand-500/50 to-transparent" />
      </div>

      {/* Spacer for vertical centering */}
      <div className="hidden sm:block" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-[440px]">
        {/* Brand Header */}
        <div className="mb-7 text-center">
          <div className="mb-3 flex justify-center">
            <InfinityMark className="h-11 w-20 text-brand-500 drop-shadow-[0_0_20px_rgba(255,138,0,0.35)]" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Infinity Barbers
          </h1>
          <div className="mt-2.5 flex items-center justify-center gap-3">
            <span
              aria-hidden="true"
              className="h-px w-10 bg-gradient-to-r from-transparent to-brand-500/70 sm:w-14"
            />
            <p className="text-xs font-medium text-white/75 sm:text-sm">
              Barbershop Booking &amp; Queue Management
            </p>
            <span
              aria-hidden="true"
              className="h-px w-10 bg-gradient-to-l from-transparent to-brand-500/70 sm:w-14"
            />
          </div>
        </div>

        {/* Sign-in Glass Card */}
        <section
          aria-label="Sign in"
          className="rounded-[22px] border border-white/10 bg-[#18181b]/75 p-6 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl ring-1 ring-inset ring-brand-500/15 sm:p-8"
        >
          <div className="mb-6 flex items-center gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-brand-500">
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Sign in to your account
              </h2>
              <p className="text-xs text-white/60 sm:text-sm">Access your barbershop dashboard</p>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-ui-md border border-red-400/30 bg-red-500/15 p-3 text-sm text-red-200"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
              <p className="flex-1 font-medium">{formError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-white/90"
              >
                Email address <span className="text-brand-400">*</span>
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'login-email-error' : undefined}
                  className="h-12 w-full rounded-ui-md border border-white/15 bg-white/[0.06] pl-10 pr-4 text-sm text-white placeholder:text-white/35 transition-colors hover:border-white/25 focus:border-brand-500 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p id="login-email-error" className="mt-1.5 text-xs text-red-300">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-white/90"
              >
                Password <span className="text-brand-400">*</span>
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'login-password-error' : undefined}
                  className="h-12 w-full rounded-ui-md border border-white/15 bg-white/[0.06] pl-10 pr-11 text-sm text-white placeholder:text-white/35 transition-colors hover:border-white/25 focus:border-brand-500 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-ui-sm text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="login-password-error" className="mt-1.5 text-xs text-red-300">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-6 text-sm font-semibold text-on-brand shadow-[0_12px_28px_-10px_rgba(255,138,0,0.6)] transition-all hover:bg-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <span>Signing in…</span>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign in</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Optional Install App Card */}
        {!isInstalled && (
          <>
            <div className="my-4 flex items-center gap-3 text-xs text-white/45">
              <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
              <span>or</span>
              <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
            </div>

            <div className="flex flex-col gap-3 rounded-[18px] border border-white/10 bg-[#18181b]/70 px-4 py-3.5 backdrop-blur-lg sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-ui-md bg-brand-500 text-on-brand">
                  <Download className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    Install Infinity Barbers
                  </p>
                  <p className="truncate text-xs text-white/55">
                    Faster access and smoother experience.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-brand-500/70 bg-brand-500/10 px-4 text-xs font-semibold text-brand-300 transition-colors hover:bg-brand-500 hover:text-on-brand"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Install App</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="relative z-10 mx-auto mt-8 flex w-full max-w-2xl items-center justify-center gap-4 text-center">
        <span aria-hidden="true" className="hidden h-px flex-1 bg-white/10 sm:block" />
        <p className="text-xs text-white/45">
          Infinity Barbers <span className="mx-1.5 text-brand-500/70">•</span> Professional.
          Reliable. Modern.
        </p>
        <span aria-hidden="true" className="hidden h-px flex-1 bg-white/10 sm:block" />
      </footer>
    </main>
  )
}
