import { describe, it, expect } from 'vitest'
import { createUserSchema } from '@/features/barbers/user.schema'

describe('createUserSchema', () => {
  it('validates a complete barber creation payload', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: '  Tinashe Hove  ',
      email: 'Tinashe@InfinityBarbers.local',
      password: 'password123',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.fullName).toBe('Tinashe Hove')
      expect(result.data.email).toBe('tinashe@infinitybarbers.local')
      expect(result.data.password).toBe('password123')
      expect(result.data.role).toBe('barber')
    }
  })

  it('accepts administrator accounts', () => {
    const result = createUserSchema.safeParse({
      role: 'admin',
      fullName: 'Shop Admin',
      email: 'admin@example.com',
      password: 'password123',
    })

    expect(result.success).toBe(true)
  })

  it('rejects roles outside the supported account types', () => {
    const result = createUserSchema.safeParse({
      role: 'client',
      fullName: 'Tinashe Hove',
      email: 'tinashe@example.com',
      password: 'password123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects passwords under 8 characters', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: 'Tinashe Hove',
      email: 'tinashe@infinitybarbers.local',
      password: '1234567', // 7 chars
    })

    expect(result.success).toBe(false)
  })

  it('rejects passwords exceeding 72 characters', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: 'Tinashe Hove',
      email: 'tinashe@infinitybarbers.local',
      password: 'a'.repeat(73),
    })

    expect(result.success).toBe(false)
  })

  it('rejects invalid email formats', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: 'Tinashe Hove',
      email: 'tinashe',
      password: 'password123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects emails exceeding 255 characters', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: 'Tinashe Hove',
      email: `${'a'.repeat(250)}@infinitybarbers.local`,
      password: 'password123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects empty fullName', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: '   ',
      email: 'tinashe@infinitybarbers.local',
      password: 'password123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects fullName exceeding 100 characters', () => {
    const result = createUserSchema.safeParse({
      role: 'barber',
      fullName: 'a'.repeat(101),
      email: 'tinashe@infinitybarbers.local',
      password: 'password123',
    })

    expect(result.success).toBe(false)
  })
})
