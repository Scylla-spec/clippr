import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin')
  const allowedOriginsEnv = Deno.env.get('ALLOWED_ORIGINS') || ''
  const allowedOrigins = allowedOriginsEnv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }

  if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
    headers['Access-Control-Allow-Origin'] = origin
  }

  return headers
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401, corsHeaders)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error('Missing required environment keys in delete-user function')
      return jsonResponse({ error: 'Server configuration error' }, 500, corsHeaders)
    }

    // 1. Verify caller is an active administrator.
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user: callerUser },
      error: callerError,
    } = await userClient.auth.getUser()

    if (callerError || !callerUser) {
      return jsonResponse({ error: 'Invalid or expired caller token' }, 401, corsHeaders)
    }

    const { data: callerProfile, error: profileError } = await userClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', callerUser.id)
      .single()

    if (
      profileError ||
      !callerProfile ||
      callerProfile.role !== 'admin' ||
      !callerProfile.is_active
    ) {
      return jsonResponse(
        { error: 'Forbidden: caller must be an active administrator' },
        403,
        corsHeaders,
      )
    }

    // 2. Validate payload.
    let body: unknown
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: 'Invalid JSON request payload' }, 400, corsHeaders)
    }

    const userId =
      typeof body === 'object' && body !== null && 'userId' in body ? body.userId : null
    if (typeof userId !== 'string' || !UUID_REGEX.test(userId)) {
      return jsonResponse({ error: 'A valid userId is required' }, 400, corsHeaders)
    }

    if (userId === callerUser.id) {
      return jsonResponse({ error: 'You cannot delete your own account' }, 400, corsHeaders)
    }

    // 3. Check target profile and prevent removing the last active admin or someone with bookings.
    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    const { data: target, error: targetError } = await adminClient
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', userId)
      .maybeSingle()

    if (targetError) {
      console.error('Failed to look up target profile:', targetError.message)
      return jsonResponse({ error: 'Failed to look up user' }, 500, corsHeaders)
    }

    if (!target) {
      return jsonResponse({ error: 'User not found' }, 404, corsHeaders)
    }

    if (target.role === 'admin' && target.is_active) {
      const { count: adminCount, error: countError } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
        .eq('is_active', true)

      if (countError) {
        console.error('Failed to count active admins:', countError.message)
        return jsonResponse({ error: 'Failed to validate admin accounts' }, 500, corsHeaders)
      }

      if ((adminCount ?? 0) <= 1) {
        return jsonResponse(
          { error: 'Cannot delete the last active administrator account' },
          409,
          corsHeaders,
        )
      }
    }

    const { count: bookingCount, error: bookingsError } = await adminClient
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .or(`barber_id.eq.${userId},created_by.eq.${userId}`)

    if (bookingsError) {
      console.error('Failed to check booking references:', bookingsError.message)
      return jsonResponse({ error: 'Failed to check booking history' }, 500, corsHeaders)
    }

    if ((bookingCount ?? 0) > 0) {
      return jsonResponse(
        {
          error:
            'This team member has booking history and cannot be deleted. Deactivate their account instead to preserve records and reports.',
        },
        409,
        corsHeaders,
      )
    }

    // 4. Delete auth user (cascades to public.profiles).
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId)
    if (deleteError) {
      console.error('Failed to delete auth user:', deleteError.message)
      return jsonResponse({ error: 'Failed to delete user account' }, 500, corsHeaders)
    }

    return jsonResponse({ message: 'User deleted successfully', id: userId }, 200, corsHeaders)
  } catch (err) {
    console.error('Unhandled server error in delete-user:', err)
    return jsonResponse({ error: 'An unexpected internal error occurred' }, 500, corsHeaders)
  }
})
