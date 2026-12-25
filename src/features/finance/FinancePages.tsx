import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  Paperclip,
  Plus,
  ReceiptText,
  Search,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { Card, CardBody } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorMessage } from '@/components/ui/ErrorMessage'
import { toHarareDateString } from '@/lib/dates'
import {
  openFinanceReceipt,
  useCreateFinanceTransaction,
  useFinanceTransactions,
  type FinanceFilters,
  type FinanceTransaction,
} from './useFinance'

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'EcoCash', 'Card', 'Other'] as const
const INCOME_CATEGORIES = [
  'Haircut',
  'Beard trimming',
  'Walk-in payment',
  'Appointment payment',
  'Other income',
]
const EXPENSE_CATEGORIES = [
  'Shop rent',
  'Electricity',
  'Water',
  'Internet',
  'Spirit and disinfectants',
  'Barber equipment',
  'Clippers and shaving machines',
  'Salaries',
  'Repairs and maintenance',
  'Other expenses',
]

function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Harare',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}

function FinanceHeader({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <header>
      <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-text-muted">{description}</p>
    </header>
  )
}

function TransactionForm({
  type,
  onSuccess,
}: {
  type: 'income' | 'expense'
  onSuccess?: () => void
}) {
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [transactionDate, setTransactionDate] = useState(toHarareDateString())
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>('Cash')
  const [description, setDescription] = useState('')
  const [receipt, setReceipt] = useState<File | null>(null)
  const [validationError, setValidationError] = useState('')
  const createTransaction = useCreateFinanceTransaction()

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setValidationError('')
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setValidationError('Enter an amount greater than zero.')
      return
    }
    if (!category.trim()) {
      setValidationError('Choose or enter a category.')
      return
    }

    try {
      await createTransaction.mutateAsync({
        type,
        amount: parsedAmount,
        category: category.trim(),
        transaction_date: transactionDate,
        payment_method: paymentMethod,
        description: description.trim(),
        receipt,
      })
      setAmount('')
      setCategory('')
      setDescription('')
      setReceipt(null)
      onSuccess?.()
    } catch {
      // Mutation renders the existing repository-standard toast error.
    }
  }

  return (
    <Card className="border border-border">
      <CardBody className="p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full ${
              type === 'income'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {type === 'income' ? (
              <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <h2 className="font-bold text-text">
            Record {type === 'income' ? 'income' : 'expense'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {validationError && (
            <p role="alert" className="rounded-ui-md bg-status-danger-bg px-3 py-2 text-sm text-status-danger-text">
              {validationError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-text">
              Amount
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                required
                className="mt-1 min-h-12 w-full rounded-ui-md border border-border bg-surface px-3 text-base text-text"
              />
            </label>
            <label className="text-sm font-medium text-text">
              Date
              <input
                type="date"
                value={transactionDate}
                max={toHarareDateString()}
                onChange={(event) => setTransactionDate(event.target.value)}
                required
                className="mt-1 min-h-12 w-full rounded-ui-md border border-border bg-surface px-3 text-base text-text"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-text">
              Category
              <input
                list={`${type}-categories`}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="Choose or type a category"
                maxLength={100}
                required
                className="mt-1 min-h-12 w-full rounded-ui-md border border-border bg-surface px-3 text-base text-text"
              />
              <datalist id={`${type}-categories`}>
                {categories.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
            <label className="text-sm font-medium text-text">
              Payment method
              <select
                value={paymentMethod}
                onChange={(event) =>
                  setPaymentMethod(event.target.value as (typeof PAYMENT_METHODS)[number])
                }
                className="mt-1 min-h-12 w-full rounded-ui-md border border-border bg-surface px-3 text-base text-text"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm font-medium text-text">
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Optional notes"
              className="mt-1 w-full rounded-ui-md border border-border bg-surface px-3 py-2.5 text-base text-text"
            />
          </label>

          {type === 'expense' && (
            <label className="block text-sm font-medium text-text">
              Receipt <span className="font-normal text-text-muted">(optional)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => setReceipt(event.target.files?.[0] ?? null)}
                className="mt-1 block w-full rounded-ui-md border border-border bg-surface px-3 py-2 text-sm text-text file:mr-3 file:border-0 file:bg-brand-100 file:px-3 file:py-2 file:text-brand-text"
              />
            </label>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              isLoading={createTransaction.isPending}
              className="gap-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Record {type}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function TransactionList({
  transactions,
  limit,
}: {
  transactions: FinanceTransaction[]
  limit?: number
}) {
  const rows = limit ? transactions.slice(0, limit) : transactions

  if (!rows.length) {
    return (
      <EmptyState
        icon={<ReceiptText className="h-9 w-9" aria-hidden="true" />}
        title="No transactions yet"
        description="Recorded income and expenses will appear here."
      />
    )
  }

  return (
    <div className="divide-y divide-border">
      {rows.map((transaction) => (
        <div
          key={transaction.id}
          className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              transaction.type === 'income'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {transaction.type === 'income' ? (
              <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text">
              {transaction.description || transaction.category}
            </p>
            <p className="mt-0.5 truncate text-xs text-text-muted">
              {transaction.category} · {transaction.payment_method} · {formatDate(transaction.transaction_date)}
            </p>
          </div>
          {transaction.receipt_url && (
            <button
              type="button"
              aria-label="Open receipt"
              onClick={() => {
                if (transaction.receipt_url) {
                  void openFinanceReceipt(transaction.receipt_url)
                }
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-page"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <p
            className={`shrink-0 text-sm font-bold tabular-nums ${
              transaction.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
            }`}
          >
            {transaction.type === 'income' ? '+' : '-'}
            {formatMoney(Number(transaction.amount))}
          </p>
        </div>
      ))}
    </div>
  )
}

export function FinanceOverviewPage() {
  const { data: transactions = [], isLoading, error, refetch } =
    useFinanceTransactions()
  const today = toHarareDateString()
  const month = today.slice(0, 7)

  const metrics = useMemo(() => {
    const income = transactions.filter((item) => item.type === 'income')
    const expenses = transactions.filter((item) => item.type === 'expense')
    return {
      income: income.reduce((sum, item) => sum + Number(item.amount), 0),
      expenses: expenses.reduce((sum, item) => sum + Number(item.amount), 0),
      todayIncome: income.filter((item) => item.transaction_date === today).reduce((sum, item) => sum + Number(item.amount), 0),
      todayExpenses: expenses.filter((item) => item.transaction_date === today).reduce((sum, item) => sum + Number(item.amount), 0),
      monthIncome: income.filter((item) => item.transaction_date.startsWith(month)).reduce((sum, item) => sum + Number(item.amount), 0),
      monthExpenses: expenses.filter((item) => item.transaction_date.startsWith(month)).reduce((sum, item) => sum + Number(item.amount), 0),
    }
  }, [transactions, today, month])

  const chart = useMemo(() => {
    const date = new Date(`${today}T12:00:00`)
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(date.getFullYear(), date.getMonth() - (5 - index), 1)
      const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`
      const rows = transactions.filter((item) => item.transaction_date.startsWith(key))
      return {
        key,
        label: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(monthDate),
        income: rows.filter((item) => item.type === 'income').reduce((sum, item) => sum + Number(item.amount), 0),
        expenses: rows.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount), 0),
      }
    })
  }, [transactions, today])
  const chartMax = Math.max(1, ...chart.flatMap((item) => [item.income, item.expenses]))

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-text-muted">Loading financial overview…</p>
  }
  if (error) {
    return <ErrorMessage message={error instanceof Error ? error.message : 'Failed to load finances'} onRetry={() => void refetch()} />
  }

  const summaryCards = [
    { label: 'Total income', value: metrics.income, Icon: TrendingUp, tone: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40' },
    { label: 'Total expenses', value: metrics.expenses, Icon: TrendingDown, tone: 'text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-950/40' },
    { label: 'Net cash movement', value: metrics.income - metrics.expenses, Icon: WalletCards, tone: 'text-brand-700 bg-brand-50 dark:text-brand-300 dark:bg-brand-950/40' },
    { label: 'Today', value: metrics.todayIncome - metrics.todayExpenses, Icon: CalendarDays, tone: 'text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/40' },
  ]

  return (
    <div className="space-y-5">
      <FinanceHeader title="Financial Overview" description="A simple view of income, expenses, and cash movement." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ label, value, Icon, tone }) => (
          <Card key={label} className="border border-border">
            <CardBody className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
                <p className={`mt-2 text-2xl font-bold tabular-nums ${value < 0 ? 'text-red-700 dark:text-red-400' : 'text-text'}`}>
                  {formatMoney(value)}
                </p>
              </div>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="border border-border lg:col-span-8">
          <CardBody className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-text">Income vs expenses</h2>
                <p className="mt-1 text-xs text-text-muted">Last six months</p>
              </div>
              <div className="flex gap-3 text-xs text-text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Income</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" />Expenses</span>
              </div>
            </div>
            <div className="mt-6 grid h-56 grid-cols-6 items-end gap-2 border-b border-border">
              {chart.map((item) => (
                <div key={item.key} className="relative flex h-full min-w-0 items-end justify-center gap-1">
                  <div className="flex h-full flex-1 items-end">
                    <span
                      title={`${item.label} income: ${formatMoney(item.income)}`}
                      className="mx-auto w-full max-w-5 rounded-t bg-emerald-500"
                      style={{ height: `${Math.max(item.income ? 8 : 2, (item.income / chartMax) * 100)}%` }}
                    />
                  </div>
                  <div className="flex h-full flex-1 items-end">
                    <span
                      title={`${item.label} expenses: ${formatMoney(item.expenses)}`}
                      className="mx-auto w-full max-w-5 rounded-t bg-red-400"
                      style={{ height: `${Math.max(item.expenses ? 8 : 2, (item.expenses / chartMax) * 100)}%` }}
                    />
                  </div>
                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-text-muted">{item.label}</span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card className="border border-border lg:col-span-4">
          <CardBody className="p-5">
            <h2 className="font-bold text-text">This month</h2>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-ui-md bg-emerald-50 px-3 py-3 dark:bg-emerald-950/30">
                <span className="text-sm text-text-muted">Income</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">{formatMoney(metrics.monthIncome)}</span>
              </div>
              <div className="flex items-center justify-between rounded-ui-md bg-red-50 px-3 py-3 dark:bg-red-950/30">
                <span className="text-sm text-text-muted">Expenses</span>
                <span className="font-bold text-red-700 dark:text-red-300">{formatMoney(metrics.monthExpenses)}</span>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-xs uppercase tracking-wide text-text-muted">Today</p>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-emerald-700 dark:text-emerald-300">+{formatMoney(metrics.todayIncome)}</span>
                  <span className="text-red-700 dark:text-red-300">-{formatMoney(metrics.todayExpenses)}</span>
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <Card className="border border-border">
        <CardBody className="p-5">
          <h2 className="mb-3 font-bold text-text">Recent transactions</h2>
          <TransactionList transactions={transactions} limit={8} />
        </CardBody>
      </Card>
    </div>
  )
}

export function FinanceIncomePage() {
  const { data: transactions = [], isLoading, error, refetch } =
    useFinanceTransactions({ type: 'income' })

  return (
    <div className="space-y-5">
      <FinanceHeader title="Income" description="Record payments received by the business." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <TransactionForm type="income" />
        <Card className="border border-border">
          <CardBody className="p-5">
            <h2 className="mb-3 font-bold text-text">Recent income</h2>
            {isLoading ? (
              <p className="py-8 text-center text-sm text-text-muted">Loading income…</p>
            ) : error ? (
              <ErrorMessage message={error instanceof Error ? error.message : 'Failed to load income'} onRetry={() => void refetch()} />
            ) : (
              <TransactionList transactions={transactions} limit={12} />
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

export function FinanceExpensesPage() {
  const { data: transactions = [], isLoading, error, refetch } =
    useFinanceTransactions({ type: 'expense' })

  return (
    <div className="space-y-5">
      <FinanceHeader title="Expenses" description="Record money spent and attach an optional receipt." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <TransactionForm type="expense" />
        <Card className="border border-border">
          <CardBody className="p-5">
            <h2 className="mb-3 font-bold text-text">Recent expenses</h2>
            {isLoading ? (
              <p className="py-8 text-center text-sm text-text-muted">Loading expenses…</p>
            ) : error ? (
              <ErrorMessage message={error instanceof Error ? error.message : 'Failed to load expenses'} onRetry={() => void refetch()} />
            ) : (
              <TransactionList transactions={transactions} limit={12} />
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

function csvCell(value: string | number) {
  const text = String(value)
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export function FinanceTransactionsPage() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState<'' | 'income' | 'expense'>('')
  const [category, setCategory] = useState('')
  const [paymentMethod, setPaymentMethod] =
    useState<'' | 'Cash' | 'Bank Transfer' | 'EcoCash' | 'Card' | 'Other'>('')
  const [search, setSearch] = useState('')

  const filters: FinanceFilters = {
    from: from || undefined,
    to: to || undefined,
    type: type || undefined,
    category: category || undefined,
    paymentMethod: paymentMethod || undefined,
  }
  const { data: transactions = [], isLoading, error, refetch } =
    useFinanceTransactions(filters)

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return transactions
    return transactions.filter((item) =>
      [item.description, item.category, item.payment_method, item.recorder?.full_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    )
  }, [transactions, search])

  const categories = useMemo(
    () => [...new Set(transactions.map((item) => item.category))].sort(),
    [transactions],
  )

  const downloadCsv = () => {
    const rows = [
      ['Date', 'Type', 'Description', 'Category', 'Amount', 'Payment method', 'Recorded by'],
      ...filtered.map((item) => [
        item.transaction_date,
        item.type,
        item.description,
        item.category,
        Number(item.amount).toFixed(2),
        item.payment_method,
        item.recorder?.full_name ?? '',
      ]),
    ]
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'infinity-barbers-finances.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="space-y-5">
      <FinanceHeader title="Transactions" description="Combined income and expense history." />
      <Card className="border border-border">
        <CardBody className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]">
            <label className="text-xs font-medium text-text-muted">
              From
              <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="mt-1 min-h-11 w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text" />
            </label>
            <label className="text-xs font-medium text-text-muted">
              To
              <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="mt-1 min-h-11 w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text" />
            </label>
            <label className="text-xs font-medium text-text-muted">
              Type
              <select value={type} onChange={(event) => setType(event.target.value as '' | 'income' | 'expense')} className="mt-1 min-h-11 w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text">
                <option value="">All types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </label>
            <label className="text-xs font-medium text-text-muted">
              Category
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text">
                <option value="">All categories</option>
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-text-muted">
              Payment method
              <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as '' | 'Cash' | 'Bank Transfer' | 'EcoCash' | 'Card' | 'Other')} className="mt-1 min-h-11 w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text">
                <option value="">All methods</option>
                {PAYMENT_METHODS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <Button type="button" variant="secondary" onClick={downloadCsv} disabled={!filtered.length} className="gap-2 self-end">
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV
            </Button>
          </div>
          <label className="mt-3 flex min-h-11 items-center gap-2 rounded-ui-md border border-border bg-surface px-3 text-text-muted">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sr-only">Search transactions</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search description, category, or recorder" className="min-h-10 w-full bg-transparent text-sm text-text outline-none" />
          </label>
        </CardBody>
      </Card>

      <Card className="border border-border">
        <CardBody className="p-0">
          {isLoading ? (
            <p className="py-12 text-center text-sm text-text-muted">Loading transactions…</p>
          ) : error ? (
            <div className="p-4"><ErrorMessage message={error instanceof Error ? error.message : 'Failed to load transactions'} onRetry={() => void refetch()} /></div>
          ) : !filtered.length ? (
            <div className="p-5"><EmptyState title="No transactions found" description="Try changing the filters or date range." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-page/60 text-xs uppercase tracking-wide text-text-muted">
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Recorded by</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${item.type === 'income' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'}`}>
                          {item.type === 'income' ? <ArrowDownRight className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                          {item.type === 'income' ? 'Income' : 'Expense'}
                        </span>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 font-medium text-text">
                        {item.description || '—'}
                        {item.receipt_url && (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.receipt_url) {
                                void openFinanceReceipt(item.receipt_url)
                              }
                            }}
                            className="ml-2 inline-flex text-text-muted hover:text-brand-text"
                            aria-label="Open receipt"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-text-muted">{item.category}</td>
                      <td className={`px-4 py-3 font-bold tabular-nums ${item.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                        {item.type === 'income' ? '+' : '-'}{formatMoney(Number(item.amount))}
                      </td>
                      <td className="px-4 py-3 text-text-muted">{item.payment_method}</td>
                      <td className="px-4 py-3 text-text-muted">{formatDate(item.transaction_date)}</td>
                      <td className="px-4 py-3 text-text-muted">{item.recorder?.full_name ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
