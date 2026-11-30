import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

type CreateUserPayload = Record<string, unknown>

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isPayload(value: unknown): value is CreateUserPayload {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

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

  // If ALLOWED_ORIGINS is empty (dev) or origin matches the allowlist, reflect it
  if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
    headers['Access-Control-Allow-Origin'] = origin
  }

  return headers
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req)

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error('Missing required environment keys in create-user function')
      return new Response(JSON.stringify({ error: 'Server configuration error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 1. Verify caller identity and admin role using their JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user: callerUser },
      error: callerError,
    } = await userClient.auth.getUser()

    if (callerError || !callerUser) {
      return new Response(JSON.stringify({ error: 'Invalid or expired caller token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Verify admin role in profiles table
    const { data: callerProfile, error: profileCheckError } = await userClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', callerUser.id)
      .single()

    if (
      profileCheckError ||
      !callerProfile ||
      callerProfile.role !== 'admin' ||
      !callerProfile.is_active
    ) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: caller must be an active administrator' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    // 2. Parse and validate body
    let body: unknown
    try {
      body = await req.json()
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON request payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (!isPayload(body)) {
      return new Response(JSON.stringify({ error: 'Invalid request payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { email, password, fullName } = body
    const role = body.role

    if (
      !email ||
      typeof email !== 'string' ||
      !EMAIL_REGEX.test(email.trim()) ||
      email.trim().length > 255
    ) {
      return new Response(
        JSON.stringify({ error: 'A valid email address under 255 characters is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (
      !fullName ||
      typeof fullName !== 'string' ||
      fullName.trim().length < 1 ||
      fullName.trim().length > 100
    ) {
      return new Response(
        JSON.stringify({ error: 'Full name must be between 1 and 100 characters' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (!password || typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return new Response(
        JSON.stringify({ error: 'Password must be between 8 and 72 characters' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (role !== 'admin' && role !== 'barber') {
      return new Response(JSON.stringify({ error: 'Role must be admin or barber' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const trimmedFullName = fullName.trim()

    // 3. Use admin service role client to create the auth user.
    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    const { data: createdAuth, error: createError } = await adminClient.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: trimmedFullName,
      },
    })

    if (createError || !createdAuth.user) {
      const errMsg = createError?.message ?? ''
      if (
        errMsg.toLowerCase().includes('already') ||
        errMsg.toLowerCase().includes('registered') ||
        errMsg.toLowerCase().includes('exists')
      ) {
        return new Response(
          JSON.stringify({ error: 'A user with this email address already exists' }),
          {
            status: 409,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          },
        )
      }

      console.error('Failed to create auth user:', createError?.message)
      return new Response(JSON.stringify({ error: 'Failed to create user account' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // The profile role is authoritative; never trust editable auth metadata for privileges.
    const { data: profile, error: upsertError } = await adminClient
      .from('profiles')
      .upsert({
        id: createdAuth.user.id,
        full_name: trimmedFullName,
        role,
        is_active: true,
      })
      .select()
      .single()

    if (upsertError) {
      console.error('Failed to upsert user profile:', upsertError.message)
      const { error: cleanupError } = await adminClient.auth.admin.deleteUser(createdAuth.user.id)
      if (cleanupError) {
        console.error('Failed to clean up auth user after profile creation failed:', cleanupError)
      }
      return new Response(JSON.stringify({ error: 'Failed to create user profile' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(
      JSON.stringify({
        message: 'User created successfully',
        user: profile,
      }),
      {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  } catch (err) {
    console.error('Unhandled server error in create-user:', err)
    return new Response(JSON.stringify({ error: 'An unexpected internal error occurred' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
