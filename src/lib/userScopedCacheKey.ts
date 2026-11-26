export async function userScopedCacheKey({
  request,
}: {
  request: Request
}): Promise<Request> {
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  const payload = token?.split('.')[1]
  let userId = 'anonymous'

  if (payload) {
    try {
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
      const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as {
        sub?: unknown
      }
      if (typeof claims.sub === 'string' && claims.sub.length > 0) {
        userId = claims.sub
      }
    } catch {
      userId = 'anonymous'
    }
  }

  const cacheUrl = new URL(request.url)
  cacheUrl.searchParams.set('__cache_user', userId)

  const headers = new Headers(request.headers)
  headers.set('Authorization', `Bearer ${userId}`)

  return new Request(cacheUrl, { headers })
}
