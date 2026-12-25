import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  FinanceIncomePage,
  FinanceOverviewPage,
} from '@/features/finance/FinancePages'
import * as financeHook from '@/features/finance/useFinance'

vi.mock('@/features/finance/useFinance', () => {
  return {
    openFinanceReceipt: vi.fn(),
    useFinanceTransactions: vi.fn(),
    useCreateFinanceTransaction: vi.fn(),
  }
})

describe('Finance pages', () => {
  const mutateAsync = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    vi.spyOn(financeHook, 'useFinanceTransactions').mockReturnValue({
      data: [
        {
          id: 'income-1',
          type: 'income',
          amount: 25,
          category: 'Haircut',
          transaction_date: '2026-12-23',
          payment_method: 'Cash',
          description: 'Haircut payment',
          receipt_url: null,
          booking_id: null,
          recorded_by: 'admin-1',
          created_at: '2026-12-23T10:00:00.000Z',
          recorder: { full_name: 'Shop Admin' },
        },
        {
          id: 'expense-1',
          type: 'expense',
          amount: 10,
          category: 'Shop rent',
          transaction_date: '2026-12-23',
          payment_method: 'EcoCash',
          description: 'Monthly contribution',
          receipt_url: null,
          booking_id: null,
          recorded_by: 'admin-1',
          created_at: '2026-12-23T09:00:00.000Z',
          recorder: { full_name: 'Shop Admin' },
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof financeHook.useFinanceTransactions>)

    vi.spyOn(financeHook, 'useCreateFinanceTransaction').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof financeHook.useCreateFinanceTransaction>)
  })

  it('shows total income and expense totals', () => {
    render(<FinanceOverviewPage />)

    expect(screen.getByText('Financial Overview')).toBeInTheDocument()
    expect(screen.getAllByText('$25.00').length).toBeGreaterThan(0)
    expect(screen.getAllByText('$10.00').length).toBeGreaterThan(0)
  })

  it('records a manual income transaction', async () => {
    render(<FinanceIncomePage />)

    await userEvent.type(screen.getByLabelText('Amount'), '25')
    await userEvent.type(screen.getByLabelText('Category'), 'Haircut')
    await userEvent.type(screen.getByLabelText('Description'), 'Haircut payment')
    await userEvent.click(screen.getByRole('button', { name: 'Record income' }))

    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'income',
        amount: 25,
        category: 'Haircut',
        description: 'Haircut payment',
        payment_method: 'Cash',
      }),
    )
  })
})
