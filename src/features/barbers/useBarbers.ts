import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/lib/database.types'
import type { CreateUserFormData } from './user.schema'

export const BARBERS_QUERY_KEY = ['barbers'] as const
export const TEAM_MEMBERS_QUERY_KEY = ['team-members'] as const

/**
 * Maps Edge Function error responses to friendly user messages.
 */
async function mapFunctionError(err: unknown, fnName: string): Promise<string> {
  if (err instanceof Error) {
    const msg = err.message
    if ('context' in err && err.context instanceof Response) {
      try {
        const responseBody: unknown = await err.context.clone().json()
        if (
          responseBody !== null &&
          typeof responseBody === 'object' &&
          'error' in responseBody &&
          typeof responseBody.error === 'string'
        ) {
          return mapFunctionMessage(responseBody.error, fnName)
        }
      } catch {
        // Fall back to the SDK error when the response is not JSON.
      }
    }
    return mapFunctionMessage(msg, fnName)
  }
  return 'Request failed. Please try again.'
}

function mapFunctionMessage(msg: string, fnName: string): string {
  const lower = msg.toLowerCase()

  if (lower.includes('failed to send a request') || lower.includes('failed to fetch')) {
    return `Unable to reach the server. Please verify the ${fnName} Edge Function is deployed.`
  }
  if (
    lower.includes('already registered') ||
    lower.includes('already exists') ||
    lower.includes('duplicate')
  ) {
    return 'An account with this email address already exists.'
  }
  if (lower.includes('forbidden') || lower.includes('403')) {
    return 'Permission denied: Only active administrators can manage team accounts.'
  }
  if (lower.includes('unauthorized') || lower.includes('token') || lower.includes('401')) {
    return 'Your session has expired. Please sign in again.'
  }
  return msg
}

/**
 * Fetch all barbers (active and inactive) for admin management.
 */
export function useBarbers() {
  return useQuery({
    queryKey: BARBERS_QUERY_KEY,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'barber')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data ?? []
    },
  })
}

export function useTeamMembers() {
  return useQuery({
    queryKey: TEAM_MEMBERS_QUERY_KEY,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data ?? []
    },
  })
}

/**
 * Creates a user and profile row securely via the Supabase Edge Function.
 * The Edge Function verifies that the caller is an active admin.
 */
export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreateUserFormData) => {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: input,
      })

      if (error) {
        throw new Error(await mapFunctionError(error, 'create-user'))
      }

      if (data && typeof data === 'object' && 'error' in data) {
        const serverError = new Error(String((data as { error: unknown }).error))
        throw new Error(await mapFunctionError(serverError, 'create-user'))
      }

      return data
    },
    onSuccess: (_data, input) => {
      toast.success(`${input.role === 'admin' ? 'Administrator' : 'Barber'} account created`)
      void queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: BARBERS_QUERY_KEY })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to create user')
    },
  })
}

/**
 * Toggles a barber's is_active status.
 * Allowed for admins via RLS.
 */
export function useToggleBarberActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ is_active })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      toast.success(`${data.full_name} ${data.is_active ? 'activated' : 'deactivated'}`)
      void queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: BARBERS_QUERY_KEY })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to change member status')
    },
  })
}

/**
 * Updates a team member's display name and role.
 * Allowed for admins via RLS.
 */
export function useUpdateTeamMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      full_name,
      role,
    }: {
      id: string
      full_name: string
      role: Profile['role']
    }) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: full_name.trim(), role })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      toast.success(`${data.full_name} updated`)
      void queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: BARBERS_QUERY_KEY })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update team member')
    },
  })
}

/**
 * Permanently deletes a team member account via the delete-user Edge Function.
 * The Edge Function prevents deleting yourself, the last active admin, or users with bookings.
 */
export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId },
      })

      if (error) {
        throw new Error(await mapFunctionError(error, 'delete-user'))
      }

      if (data && typeof data === 'object' && 'error' in data) {
        const serverError = new Error(String((data as { error: unknown }).error))
        throw new Error(await mapFunctionError(serverError, 'delete-user'))
      }

      return data
    },
    onSuccess: () => {
      toast.success('Team member deleted')
      void queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: BARBERS_QUERY_KEY })
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to delete team member')
    },
  })
}
