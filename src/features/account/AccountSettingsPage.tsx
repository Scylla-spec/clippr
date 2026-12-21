import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  Clock3,
  Download,
  Eye,
  EyeOff,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  UserRound,
  Wifi,
  WifiOff,
  type LucideIcon,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useOnlineStatus } from '@/features/pwa/useOnlineStatus'
import { usePwaInstall } from '@/features/pwa/usePwaInstall'
import {
  APP_TIMEZONE,
  DEFAULT_DURATION_MIN,
  REALTIME_FALLBACK_INTERVAL_MS,
  ZW_COUNTRY_CODE,
} from '@/lib/constants'
import { supabase } from '@/lib/supabase'
import { getStoredTheme, setTheme, type ThemeMode } from '@/lib/theme'

function SectionHeader({
  Icon,
  title,
  description,
}: {
  Icon: LucideIcon
  title: string
  description: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-ui-md bg-brand-500/10 text-brand-text dark:bg-brand-500/15 dark:text-brand-300">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-text sm:text-lg">{title}</h2>
        <p className="mt-0.5 text-sm text-text-muted">{description}</p>
      </div>
    </div>
  )
}

function PasswordInputWithToggle({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  show: boolean
  onToggle: () => void
}) {
  return (
    <div className="w-full space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
        <span className="ml-1 text-status-danger-text" aria-hidden="true">
          *
        </span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          minLength={8}
          required
          className="block min-h-touch w-full rounded-ui-md border border-border bg-surface px-3.5 py-2.5 pr-11 text-sm text-text shadow-ui-sm transition-colors placeholder:text-text-muted focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-ui-sm text-text-muted hover:bg-page hover:text-text"
        >
          {show ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  )
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string; Icon: LucideIcon }> = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
]

function AccountSettings({ title, showSignOut = false }: { title: string; showSignOut?: boolean }) {
  const navigate = useNavigate()
  const { user, refreshProfile, signOut } = useAuth()
  const isOnline = useOnlineStatus()
  const { isInstallable, isInstalled, isIosSafari, installApp } = usePwaInstall()

  const initialName = user?.profile?.full_name ?? ''
  const [fullName, setFullName] = useState(initialName)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme())
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const trimmedName = fullName.trim()
  const isProfileDirty = trimmedName !== initialName.trim()
  const meetsLength = newPassword.length >= 8
  const passwordsMatch = Boolean(confirmPassword) && newPassword === confirmPassword
  const roleLabel = user?.profile?.role === 'admin' ? 'Administrator' : 'Barber'
  const initials = (user?.profile?.full_name ?? user?.email ?? 'U')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  const handleThemeChange = (mode: ThemeMode) => {
    setThemeMode(mode)
    setTheme(mode)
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
      isInstalled
        ? 'Infinity Barbers is already installed on this device.'
        : isIosSafari
          ? 'In Safari, tap Share, then Add to Home Screen.'
          : 'Open your browser menu and choose Install app.',
    )
  }

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to sign out')
    } finally {
      setIsSigningOut(false)
    }
  }

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user) {
      toast.error('You must be signed in to update your profile')
      return
    }
    if (!trimmedName) {
      toast.error('Enter a name before saving')
      return
    }

    setIsSavingProfile(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: trimmedName })
        .eq('id', user.id)
        .select('id')
        .single()
      if (error) throw error

      try {
        await refreshProfile()
      } catch {
        toast.error('Your name was saved, but the page could not refresh your profile.')
        return
      }
      toast.success('Profile updated')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update profile')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!meetsLength) {
      toast.error('Password must be at least 8 characters')
      return
    }
    if (!passwordsMatch) {
      toast.error('The passwords do not match')
      return
    }

    setIsSavingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Password changed')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to change password')
    } finally {
      setIsSavingPassword(false)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage your profile, sign-in security, display theme, and device preferences.
        </p>
      </header>

      {/* Account overview strip */}
      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-base font-bold text-on-brand">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-text">
                {user?.profile?.full_name ?? 'Account'}
              </p>
              <p className="truncate text-sm text-text-muted">{user?.email ?? ''}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">{roleLabel}</Badge>
            <Badge variant="success">Active</Badge>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left column: account & security forms */}
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardBody>
              <form onSubmit={saveProfile} className="space-y-5">
                <SectionHeader
                  Icon={UserRound}
                  title="Profile"
                  description="Your display name appears in greetings, queues, schedules, and reports."
                />
                <div className="space-y-4">
                  <Input
                    label="Email address"
                    type="email"
                    value={user?.email ?? ''}
                    hint="Used to sign in. Contact the system owner to change it."
                    readOnly
                    disabled
                  />
                  <Input
                    label="Full name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    minLength={1}
                    maxLength={100}
                    required
                  />
                </div>
                <div className="flex items-center justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    isLoading={isSavingProfile}
                    disabled={!trimmedName || !isProfileDirty}
                  >
                    Save profile
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <form onSubmit={savePassword} className="space-y-5">
                <SectionHeader
                  Icon={ShieldCheck}
                  title="Security & password"
                  description="Update the password you use to sign in on this and other devices."
                />
                <div className="space-y-4">
                  <PasswordInputWithToggle
                    id="settings-new-password"
                    label="New password"
                    value={newPassword}
                    onChange={setNewPassword}
                    show={showNewPassword}
                    onToggle={() => setShowNewPassword((prev) => !prev)}
                  />
                  <PasswordInputWithToggle
                    id="settings-confirm-password"
                    label="Confirm new password"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    show={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((prev) => !prev)}
                  />
                  <ul className="space-y-1.5 text-xs" aria-label="Password requirements">
                    <li
                      className={`flex items-center gap-2 ${
                        meetsLength ? 'text-status-success-text' : 'text-text-muted'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      At least 8 characters
                    </li>
                    <li
                      className={`flex items-center gap-2 ${
                        passwordsMatch ? 'text-status-success-text' : 'text-text-muted'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      New password and confirmation match
                    </li>
                  </ul>
                </div>
                <div className="flex items-center justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    isLoading={isSavingPassword}
                    disabled={!meetsLength || !passwordsMatch}
                  >
                    Change password
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>

        {/* Right column: appearance, shop defaults, app & device */}
        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardBody className="space-y-4">
              <SectionHeader
                Icon={Palette}
                title="Appearance"
                description="Choose how Infinity Barbers looks on this device."
              />
              <div
                role="radiogroup"
                aria-label="Theme preference"
                className="grid grid-cols-3 gap-2"
              >
                {THEME_OPTIONS.map(({ value, label, Icon }) => {
                  const selected = themeMode === value
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleThemeChange(value)}
                      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-ui-md border px-2 py-2 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-brand-500 bg-brand-500/10 text-brand-text dark:bg-brand-500/15 dark:text-brand-300'
                          : 'border-border bg-page/50 text-text-muted hover:bg-page hover:text-text'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-4">
              <SectionHeader
                Icon={Globe}
                title="Shop defaults"
                description="Active regional and queue rules used across the app."
              />
              <dl className="divide-y divide-border text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-text-muted">
                    <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Timezone
                  </dt>
                  <dd className="font-medium text-text">{APP_TIMEZONE}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-text-muted">
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Phone prefix
                  </dt>
                  <dd className="font-medium text-text">{ZW_COUNTRY_CODE}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-text-muted">
                    <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Default slot
                  </dt>
                  <dd className="font-medium text-text">{DEFAULT_DURATION_MIN} min</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-text-muted">
                    <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Sync fallback
                  </dt>
                  <dd className="font-medium text-text">
                    Every {REALTIME_FALLBACK_INTERVAL_MS / 1000}s
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-4">
              <SectionHeader
                Icon={Smartphone}
                title="App & connection"
                description="Connection status and offline app installation on this device."
              />
              <div className="flex items-center justify-between gap-3 rounded-ui-md bg-page px-3.5 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-text-muted">
                  {isOnline ? (
                    <Wifi className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-status-danger-text" aria-hidden="true" />
                  )}
                  Network
                </span>
                <Badge variant={isOnline ? 'success' : 'danger'}>
                  {isOnline ? 'Online' : 'Offline'}
                </Badge>
              </div>
              {isInstalled ? (
                <p className="text-xs font-medium text-status-success-text">
                  Infinity Barbers is installed on this device.
                </p>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => void handleInstall()}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Install app on this device
                </Button>
              )}
            </CardBody>
          </Card>

          {showSignOut ? (
            <Card>
              <CardBody className="flex flex-col gap-3">
                <div>
                  <h2 className="text-base font-semibold text-text">Sign out</h2>
                  <p className="mt-0.5 text-sm text-text-muted">
                    End your current session on this device.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  isLoading={isSigningOut}
                  onClick={() => void handleSignOut()}
                  className="min-h-12 w-full"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </Button>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function AccountSettingsPage() {
  return <AccountSettings title="Settings" />
}

export function BarberAccountPage() {
  return <AccountSettings title="Account" showSignOut />
}
