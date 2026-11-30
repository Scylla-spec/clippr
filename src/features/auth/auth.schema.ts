import * as z from 'zod'

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .transform((val) => val.trim().toLowerCase()),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(6, 'Password must be at least 6 characters'),
})

export const signUpSchema = z
  .object({
    role: z.enum(['barber', 'admin']),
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
      .transform((value) => value.trim().toLowerCase()),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters'),
    setupCode: z
      .string()
      .optional()
      .transform((value) => value?.trim()),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'admin' && !data.setupCode?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['setupCode'],
        message: 'Admin setup code is required',
      })
    }
  })

export type LoginFormData = z.infer<typeof loginSchema>
export type SignUpFormData = z.infer<typeof signUpSchema>
