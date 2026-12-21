import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import { logger } from '@/lib/logger'
import { clearRuntimeCaches } from '@/lib/cache'
import type { AuthUser, SignInCredentials, UserProfile } from './auth.types'
import { AuthContext } from './useAuth'

const INACTIVE_OR_MISSING_PROFILE_MSG =
  'This account is inactive or not set up. Contact the shop admin.'

type ProfileFetchResult =
  | { status: 'ok'; profile: UserProfile | null }
  | { status: 'error'; message: string }

async function fetchProfile(userId: string): Promise<ProfileFetchResult> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      logger.error('Failed to fetch profile', error.message)
      return { status: 'error', message: error.message }
    }

    return { status: 'ok', profile: data as UserProfile | null }
  } catch (err) {
    logger.error('Unexpected error fetching profile', err)
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to load profile',
    }
  }
}

function sessionToAuthUser(session: Session, profile: UserProfile | null): AuthUser {
  return {
    id: session.user.id,
    email: session.user.email,
    profile,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const currentUserIdRef = useRef<string | null>(null)
  const isMountedRef = useRef(true)
  const isSigningOutRef = useRef(false)
  const isSigningInRef = useRef(false)

  const clearAllCaches = useCallback(async () => {
    try {
      await queryClient.resetQueries()
      queryClient.clear()
    } catch (e) {
      logger.error('Failed to clear query cache', e)
    }
    await clearRuntimeCaches()
  }, [queryClient])

  const handleUserIdChange = useCallback(
    async (newUserId: string | null) => {
      if (currentUserIdRef.current !== null && currentUserIdRef.current !== newUserId) {
        await clearAllCaches()
      }
      currentUserIdRef.current = newUserId
    },
    [clearAllCaches],
  )

  const forceLocalSignOut = useCallback(
    async ({ notify }: { notify?: string } = {}) => {
      if (isSigningOutRef.current) return
      isSigningOutRef.current = true
      try {
        if (notify) toast.error(notify)
        currentUserIdRef.current = null
        if (isMountedRef.current) {
          setUser(null)
          setIsLoading(false)
        }
        await supabase.auth.signOut({ scope: 'local' })
        await clearAllCaches()
      } catch (err) {
        logger.error('Sign out error', err)
      } finally {
        isSigningOutRef.current = false
      }
    },
    [clearAllCaches],
  )

  const signOut = useCallback(async () => {
    if (isSigningOutRef.current) return
    isSigningOutRef.current = true
    try {
      await supabase.auth.signOut()
    } catch (err) {
      logger.error('Sign out error', err)
    } finally {
      currentUserIdRef.current = null
      if (isMountedRef.current) {
        setUser(null)
        setIsLoading(false)
      }
      await clearAllCaches()
      isSigningOutRef.current = false
    }
  }, [clearAllCaches])

  const refreshProfile = useCallback(async () => {
    const userId = currentUserIdRef.current
    if (!userId) return

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) throw error
    setUser((current) => (current?.id === userId ? { ...current, profile: data } : current))
  }, [])

  const applyAuthenticatedSession = useCallback(
    async (session: Session, { isInitial }: { isInitial: boolean }) => {
      const result = await fetchProfile(session.user.id)
      if (!isMountedRef.current) return

      if (result.status === 'error') {
        // Avoid flushing an already signed-in user on transient network errors.
        if (isInitial) {
          setIsLoading(false)
        }
        return
      }

      if (!result.profile || !result.profile.is_active) {
        await forceLocalSignOut({ notify: INACTIVE_OR_MISSING_PROFILE_MSG })
        return
      }

      await handleUserIdChange(session.user.id)
      if (!isMountedRef.current) return
      setUser(sessionToAuthUser(session, result.profile))
      setIsLoading(false)
    },
    [forceLocalSignOut, handleUserIdChange],
  )

  const signIn = useCallback(
    async ({ email, password }: SignInCredentials): Promise<{ error?: string }> => {
      isSigningInRef.current = true
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) {
          logger.warn('Sign-in failed', error.message)
          return { error: error.message }
        }

        if (!data.user || !data.session) {
          return { error: 'No user returned from authentication' }
        }

        const result = await fetchProfile(data.user.id)

        if (result.status === 'error') {
          await supabase.auth.signOut({ scope: 'local' })
          currentUserIdRef.current = null
          await clearAllCaches()
          return { error: result.message || 'Unable to verify your account. Please try again.' }
        }

        if (!result.profile || !result.profile.is_active) {
          await supabase.auth.signOut({ scope: 'local' })
          currentUserIdRef.current = null
          await clearAllCaches()
          return { error: INACTIVE_OR_MISSING_PROFILE_MSG }
        }

        await handleUserIdChange(data.session.user.id)
        setUser(sessionToAuthUser(data.session, result.profile))
        setIsLoading(false)

        return {}
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'An unexpected error occurred'
        return { error: msg }
      } finally {
        isSigningInRef.current = false
      }
    },
    [clearAllCaches, handleUserIdChange],
  )

  useEffect(() => {
    isMountedRef.current = true
    let deferredTimer: number | undefined

    // Initialize session on mount
    void supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMountedRef.current) return

      if (session) {
        await applyAuthenticatedSession(session, { isInitial: true })
      } else {
        setUser(null)
        await handleUserIdChange(null)
        if (isMountedRef.current) setIsLoading(false)
      }
    })

    // Subscribe to auth state updates WITHOUT awaiting Supabase calls inside the auth lock.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      logger.debug('auth event', event)

      if (event === 'SIGNED_OUT' || !session) {
        if (deferredTimer !== undefined) window.clearTimeout(deferredTimer)
        deferredTimer = window.setTimeout(() => {
          if (!isMountedRef.current) return
          currentUserIdRef.current = null
          setUser(null)
          setIsLoading(false)
          void clearAllCaches()
        }, 0)
        return
      }

      // Skip redundant profile re-fetch right after signIn() already validated and set the user.
      if (
        event === 'SIGNED_IN' &&
        (isSigningInRef.current || currentUserIdRef.current === session.user.id)
      ) {
        return
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        if (deferredTimer !== undefined) window.clearTimeout(deferredTimer)
        deferredTimer = window.setTimeout(() => {
          if (!isMountedRef.current) return
          void applyAuthenticatedSession(session, { isInitial: false })
        }, 0)
      }
    })

    // Take the user back to /login when the tab is switched away or closed.
    const handleTabHidden = () => {
      if (currentUserIdRef.current === null || isSigningInRef.current) return
      void forceLocalSignOut()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleTabHidden()
      }
    }

    const handlePageHide = () => {
      handleTabHidden()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', handlePageHide)

    return () => {
      isMountedRef.current = false
      if (deferredTimer !== undefined) window.clearTimeout(deferredTimer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
      subscription.unsubscribe()
    }
  }, [applyAuthenticatedSession, clearAllCaches, forceLocalSignOut, handleUserIdChange])

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
