import * as z from 'zod'

export const createUserSchema = z.object({
  role: z.enum(['admin', 'barber']),
  fullName: z
    .string()
    .trim()
    .min(1, 'Full name is required')
    .max(100, 'Name must be at most 100 characters'),
  email: z
    .string()
    .min(1, 'Email is required')
    .max(255, 'Email cannot exceed 255 characters')
    .email('Please enter a valid email address')
    .transform((val) => val.trim().toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),
})

export type CreateUserFormData = z.infer<typeof createUserSchema>
