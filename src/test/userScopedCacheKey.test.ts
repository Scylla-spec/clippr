import { describe, expect, it } from 'vitest'
import { userScopedCacheKey } from '@/lib/userScopedCacheKey'

function createRequest(userId: string) {
  const payload = btoa(JSON.stringify({ sub: userId }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

  return new Request('https://project.supabase.co/rest/v1/bookings?select=*', {
    headers: {
      Authorization: `Bearer header.${payload}.signature`,
    },
  })
}

describe('userScopedCacheKey', () => {
  it('uses a distinct cache key for each authenticated user without changing the request', async () => {
    const requestA = createRequest('user-a')
    const requestB = createRequest('user-b')
    const cacheKeyA = await userScopedCacheKey({ request: requestA })
    const cacheKeyB = await userScopedCacheKey({ request: requestB })

    expect(new URL(cacheKeyA.url).searchParams.get('__cache_user')).toBe('user-a')
    expect(new URL(cacheKeyB.url).searchParams.get('__cache_user')).toBe('user-b')
    expect(cacheKeyA.headers.get('Authorization')).toBe('Bearer user-a')
    expect(requestA.url).toBe(requestB.url)
  })

  it('uses a separate cache scope for requests without a valid user token', async () => {
    const request = new Request('https://project.supabase.co/rest/v1/bookings?select=*')
    const cacheKey = await userScopedCacheKey({ request })

    expect(new URL(cacheKey.url).searchParams.get('__cache_user')).toBe('anonymous')
  })
})
