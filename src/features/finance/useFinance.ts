import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/useAuth'
import type { Tables } from '@/lib/database.types'

export type FinanceTransaction = Tables<'financial_transactions'> & {
  recorder?: { full_name: string } | null
}

export interface FinanceFilters {
  from?: string
  to?: string
  type?: 'income' | 'expense'
  category?: string
  paymentMethod?: 'Cash' | 'Bank Transfer' | 'EcoCash' | 'Card' | 'Other'
}

export interface CreateFinanceTransactionInput {
  type: 'income' | 'expense'
  amount: number
  category: string
  transaction_date: string
  payment_method: 'Cash' | 'Bank Transfer' | 'EcoCash' | 'Card' | 'Other'
  description: string
  receipt?: File | null
}

export const FINANCE_QUERY_KEY = ['finance-transactions'] as const

export function useFinanceTransactions(filters: FinanceFilters = {}) {
  return useQuery({
    queryKey: [...FINANCE_QUERY_KEY, filters],
    queryFn: async (): Promise<FinanceTransaction[]> => {
      let query = supabase
        .from('financial_transactions')
        .select(
          '*, recorder:profiles!financial_transactions_recorded_by_fkey(full_name)',
        )
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1000)

      if (filters.from) query = query.gte('transaction_date', filters.from)
      if (filters.to) query = query.lte('transaction_date', filters.to)
      if (filters.type) query = query.eq('type', filters.type)
      if (filters.category) query = query.eq('category', filters.category)
      if (filters.paymentMethod) query = query.eq('payment_method', filters.paymentMethod)

      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as unknown as FinanceTransaction[]
    },
  })
}

export function useCreateFinanceTransaction() {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (input: CreateFinanceTransactionInput) => {
      if (!user?.id) throw new Error('Your session has expired. Please sign in again.')

      let receiptUrl: string | null = null
      if (input.receipt) {
        const file = input.receipt
        if (file.size > 5 * 1024 * 1024) {
          throw new Error('Receipt files must be smaller than 5 MB.')
        }

        const extension = file.name.includes('.')
          ? file.name.split('.').pop()?.toLowerCase() ?? 'file'
          : 'file'
        const safeExtension = extension.replace(/[^a-z0-9]/g, '') || 'file'
        const path = `${user.id}/${crypto.randomUUID()}.${safeExtension}`
        const { error: uploadError } = await supabase.storage
          .from('finance-receipts')
          .upload(path, file, { cacheControl: '3600', upsert: false })
        if (uploadError) throw uploadError
        receiptUrl = path
      }

      const { error } = await supabase.from('financial_transactions').insert({
        type: input.type,
        amount: input.amount,
        category: input.category,
        transaction_date: input.transaction_date,
        payment_method: input.payment_method,
        description: input.description,
        receipt_url: receiptUrl,
        recorded_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: (_data, input) => {
      toast.success(`${input.type === 'income' ? 'Income' : 'Expense'} recorded`)
      void queryClient.invalidateQueries({ queryKey: FINANCE_QUERY_KEY })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not record transaction')
    },
  })
}

export function useRecordBookingIncome() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      bookingId,
      paymentMethod,
      description,
    }: {
      bookingId: string
      paymentMethod: 'Cash' | 'Bank Transfer' | 'EcoCash' | 'Card' | 'Other'
      description?: string
    }) => {
      const { data, error } = await supabase.rpc('record_booking_income', {
        p_booking_id: bookingId,
        p_payment_method: paymentMethod,
        p_description: description ?? '',
      })
      if (error) throw error
      return data
    },
    onSuccess: () => {
      toast.success('Booking payment recorded')
      void queryClient.invalidateQueries({ queryKey: FINANCE_QUERY_KEY })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not record booking payment')
    },
  })
}

export async function openFinanceReceipt(receiptPath: string) {
  const { data, error } = await supabase.storage
    .from('finance-receipts')
    .createSignedUrl(receiptPath, 60)
  if (error) throw error
  if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
}
