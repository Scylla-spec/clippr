import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

type SignupPayload = Record<string, unknown>

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SETUP_SECRET_MIN_LENGTH = 32

function isPayload(value: unknown): value is SignupPayload {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin')
  const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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

  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing required environment keys in initial-admin-signup function')
    return jsonResponse({ error: 'Server configuration error' }, 500, corsHeaders)
  }

  const setupSecret = Deno.env.get('INITIAL_ADMIN_SIGNUP_SECRET')
  const adminClient = createClient(supabaseUrl, serviceRoleKey)

  if (req.method === 'GET') {
    const { data: setup, error } = await adminClient
      .from('initial_admin_setup')
      .select('completed_at')
      .eq('singleton', true)
      .single()

    if (error) {
      console.error('Failed to check initial admin setup status:', error.message)
      return jsonResponse({ error: 'Unable to check admin setup status' }, 500, corsHeaders)
    }

    return jsonResponse(
      {
        available:
          typeof setupSecret === 'string' &&
          setupSecret.length >= SETUP_SECRET_MIN_LENGTH &&
          setup.completed_at === null,
      },
      200,
      corsHeaders,
    )
  }

  if (typeof setupSecret !== 'string' || setupSecret.length < SETUP_SECRET_MIN_LENGTH) {
    return jsonResponse({ error: 'Admin signup is not configured' }, 503, corsHeaders)
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON request payload' }, 400, corsHeaders)
  }

  if (!isPayload(body)) {
    return jsonResponse({ error: 'Invalid request payload' }, 400, corsHeaders)
  }

  const { email, fullName, password, setupCode } = body
  if (typeof setupCode !== 'string' || !constantTimeEqual(setupCode, setupSecret)) {
    return jsonResponse({ error: 'Invalid admin setup code' }, 403, corsHeaders)
  }

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim()) || email.trim().length > 255) {
    return jsonResponse(
      { error: 'A valid email address under 255 characters is required' },
      400,
      corsHeaders,
    )
  }

  if (typeof fullName !== 'string' || fullName.trim().length < 1 || fullName.trim().length > 100) {
    return jsonResponse(
      { error: 'Full name must be between 1 and 100 characters' },
      400,
      corsHeaders,
    )
  }

  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return jsonResponse({ error: 'Password must be between 8 and 72 characters' }, 400, corsHeaders)
  }

  const { data: createdAuth, error: createError } = await adminClient.auth.admin.createUser({
    email: email.trim().toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName.trim() },
  })

  if (createError || !createdAuth.user) {
    const message = createError?.message.toLowerCase() ?? ''
    if (
      message.includes('already') ||
      message.includes('registered') ||
      message.includes('exists')
    ) {
      return jsonResponse(
        { error: 'A user with this email address already exists' },
        409,
        corsHeaders,
      )
    }
    console.error('Failed to create initial admin account:', createError?.message)
    return jsonResponse({ error: 'Failed to create admin account' }, 400, corsHeaders)
  }

  const { error: claimError } = await adminClient.rpc('claim_initial_admin', {
    p_user_id: createdAuth.user.id,
  })

  if (claimError) {
    const { error: cleanupError } = await adminClient.auth.admin.deleteUser(createdAuth.user.id)
    if (cleanupError) {
      console.error('Failed to clean up account after admin setup failed:', cleanupError.message)
    }

    if (claimError.message.includes('already been completed')) {
      return jsonResponse(
        { error: 'Initial admin setup has already been completed' },
        409,
        corsHeaders,
      )
    }

    console.error('Failed to claim initial admin setup:', claimError.message)
    return jsonResponse({ error: 'Failed to complete admin setup' }, 500, corsHeaders)
  }

  return jsonResponse({ message: 'Initial admin account created' }, 201, corsHeaders)
})
