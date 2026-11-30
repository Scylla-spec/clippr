import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, Navigate } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'
import { loginSchema, signUpSchema, type LoginFormData, type SignUpFormData } from './auth.schema'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { AnimatedInfinity } from '@/components/brand/AnimatedInfinity'
import { supabase } from '@/lib/supabase'

type AuthMode = 'login' | 'signup'

async function getFunctionErrorMessage(error: unknown): Promise<string> {
  if (error instanceof Error && 'context' in error && error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json()
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'string'
      ) {
        return body.error
      }
    } catch {
      // Use the SDK error when the response body is not JSON.
    }
  }

  return error instanceof Error ? error.message : 'Unable to create the account'
}

export default function LoginPage() {
  const { signIn, user, isLoading: isAuthLoading } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<AuthMode>('login')
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [adminSetupAvailable, setAdminSetupAvailable] = useState(false)
  const [adminSetupError, setAdminSetupError] = useState<string | null>(null)

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const signupForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      role: 'barber',
      fullName: '',
      email: '',
      password: '',
      setupCode: '',
    },
  })

  useEffect(() => {
    let active = true

    void supabase.functions
      .invoke<{ available: boolean }>('initial-admin-signup', { method: 'GET' })
      .then(({ data, error }) => {
        if (!active) return
        if (error) throw error
        if (!data || typeof data.available !== 'boolean') {
          throw new Error('Invalid admin setup status response')
        }
        setAdminSetupAvailable(data.available)
      })
      .catch(async (error: unknown) => {
        if (!active) return
        setAdminSetupError(await getFunctionErrorMessage(error))
      })

    return () => {
      active = false
    }
  }, [])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = loginForm

  const {
    register: registerSignup,
    handleSubmit: handleSignupSubmit,
    watch: watchSignup,
    formState: { errors: signupErrors },
  } = signupForm

  const signupRole = watchSignup('role')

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
    setFormSuccess(null)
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

  const onSignUp = async (data: SignUpFormData) => {
    setFormError(null)
    setFormSuccess(null)
    setIsSubmitting(true)

    try {
      if (data.role === 'admin') {
        const { error } = await supabase.functions.invoke('initial-admin-signup', {
          body: {
            email: data.email,
            fullName: data.fullName,
            password: data.password,
            setupCode: data.setupCode,
          },
        })
        if (error) throw new Error(await getFunctionErrorMessage(error))
        setAdminSetupAvailable(false)
        setFormSuccess('Admin account created. Sign in with your new credentials.')
        setMode('login')
        signupForm.reset()
        return
      }

      const { data: result, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: { full_name: data.fullName },
        },
      })

      if (error) throw error

      setFormSuccess(
        result.user && result.session
          ? 'Barber account created.'
          : result.user
            ? 'Barber account created. Check your email to confirm before signing in.'
            : 'If an account can be created for this email, you will receive a confirmation email.',
      )
      toast.success('Sign-up submitted')
    } catch (error) {
      setFormError(
        data.role === 'admin'
          ? await getFunctionErrorMessage(error)
          : error instanceof Error
            ? error.message
            : 'Unable to create the account',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setFormError(null)
    setFormSuccess(null)
  }

  return (
    <main className="login-shell flex min-h-screen items-center justify-center px-4 py-8">
      <div className="login-shell__glow login-shell__glow--a" aria-hidden="true" />
      <div className="login-shell__glow login-shell__glow--b" aria-hidden="true" />
      <div className="login-shell__grain" aria-hidden="true" />
      <div className="login-shell__main w-full max-w-sm space-y-6">
        <div className="login-shell__brand text-center">
          <div className="login-shell__mark mb-3 flex justify-center">
            <AnimatedInfinity size={72} />
          </div>
          <h1 className="login-shell__name text-2xl font-bold tracking-tight sm:text-3xl">
            Infinity Barbers
          </h1>
          <p className="login-shell__tagline mt-1 text-sm">
            Barbershop booking &amp; queue management
          </p>
        </div>

        <Card className="login-card border-0">
          <CardBody className="p-6 sm:p-8">
            <div className="mb-6 flex rounded-ui-md bg-page p-1" aria-label="Account access">
              <button
                type="button"
                aria-pressed={mode === 'login'}
                onClick={() => changeMode('login')}
                className={`min-h-touch flex-1 rounded-ui-md px-3 text-sm font-semibold transition-colors ${
                  mode === 'login' ? 'bg-surface text-text shadow-ui-sm' : 'text-text-muted'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={mode === 'signup'}
                onClick={() => changeMode('signup')}
                className={`min-h-touch flex-1 rounded-ui-md px-3 text-sm font-semibold transition-colors ${
                  mode === 'signup' ? 'bg-surface text-text shadow-ui-sm' : 'text-text-muted'
                }`}
              >
                Create account
              </button>
            </div>

            <h2 className="login-card__title mb-6 text-lg font-semibold">
              {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
            </h2>

            {formError && (
              <div
                role="alert"
                className="login-error mb-6 flex items-start gap-3 rounded-lg p-3.5 text-sm"
              >
                <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="flex-1 font-medium">{formError}</p>
              </div>
            )}

            {formSuccess && (
              <p
                role="status"
                className="mb-5 rounded-lg bg-status-success-bg p-3 text-sm text-status-success-text"
              >
                {formSuccess}
              </p>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleSubmit(onSubmit)} className="login-form space-y-4" noValidate>
                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={errors.email?.message}
                  required
                  className="login-input"
                  {...register('email')}
                />

                <Input
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  error={errors.password?.message}
                  required
                  className="login-input"
                  {...register('password')}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="login-btn mt-2 w-full font-semibold shadow-sm"
                  isLoading={isSubmitting}
                >
                  Sign in
                </Button>
              </form>
            ) : (
              <form
                onSubmit={handleSignupSubmit(onSignUp)}
                className="login-form space-y-4"
                noValidate
              >
                <Field id="signup-role" label="Account type">
                  <select
                    id="signup-role"
                    className="block min-h-12 w-full rounded-ui-md border border-border bg-surface px-3 text-base text-text shadow-ui-sm focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text"
                    {...registerSignup('role')}
                  >
                    <option value="barber">Barber</option>
                    {adminSetupAvailable && <option value="admin">Admin (initial setup)</option>}
                  </select>
                </Field>

                {adminSetupError && (
                  <p role="status" className="text-xs text-text-muted">
                    Admin setup status is unavailable; barber registration is still available.
                  </p>
                )}

                <Input
                  label="Full name"
                  autoComplete="name"
                  placeholder="Your full name"
                  error={signupErrors.fullName?.message}
                  required
                  {...registerSignup('fullName')}
                />

                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={signupErrors.email?.message}
                  required
                  {...registerSignup('email')}
                />

                <Input
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  error={signupErrors.password?.message}
                  required
                  {...registerSignup('password')}
                />

                {signupRole === 'admin' && (
                  <Input
                    label="One-time admin setup code"
                    type="password"
                    autoComplete="off"
                    hint="Get this code from the system owner. It can only be used once."
                    error={signupErrors.setupCode?.message}
                    required
                    {...registerSignup('setupCode')}
                  />
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="login-btn mt-2 w-full font-semibold shadow-sm"
                  isLoading={isSubmitting}
                >
                  Create {signupRole === 'admin' ? 'admin' : 'barber'} account
                </Button>
              </form>
            )}
          </CardBody>
        </Card>
      </div>
    </main>
  )
}
