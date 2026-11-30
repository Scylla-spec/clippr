import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import LoginPage from '@/features/auth/LoginPage'

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  invoke: vi.fn(),
}))

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    signIn: mocks.signIn,
    signOut: vi.fn(),
    refreshProfile: vi.fn(),
  }),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { signUp: mocks.signUp },
    functions: { invoke: mocks.invoke },
  },
}))

function renderLoginPage() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
}

describe('LoginPage sign-up', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.signIn.mockResolvedValue({})
    mocks.signUp.mockResolvedValue({
      data: { user: { id: 'barber-id' }, session: { access_token: 'token' } },
      error: null,
    })
    mocks.invoke.mockResolvedValue({ data: { available: true }, error: null })
  })

  it('creates barber accounts through public signup without assigning a role in metadata', async () => {
    const user = userEvent.setup()
    renderLoginPage()

    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await user.type(screen.getByLabelText(/Full name/), 'Barber One')
    await user.type(screen.getByLabelText(/Email address/), 'barber@example.com')
    await user.type(screen.getByLabelText(/Password/), 'secure-password')
    await user.click(screen.getByRole('button', { name: 'Create barber account' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Barber account created.')
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'barber@example.com',
      password: 'secure-password',
      options: { data: { full_name: 'Barber One' } },
    })
  })

  it('creates an admin through the one-time setup function', async () => {
    const user = userEvent.setup()
    renderLoginPage()

    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await user.selectOptions(await screen.findByLabelText('Account type'), 'admin')
    await user.type(screen.getByLabelText(/Full name/), 'Shop Owner')
    await user.type(screen.getByLabelText(/Email address/), 'owner@example.com')
    await user.type(screen.getByLabelText(/Password/), 'secure-password')
    await user.type(screen.getByLabelText(/One-time admin setup code/), 'a'.repeat(32))
    await user.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Admin account created. Sign in with your new credentials.',
    )
    await waitFor(() => {
      expect(mocks.invoke).toHaveBeenLastCalledWith('initial-admin-signup', {
        body: {
          email: 'owner@example.com',
          fullName: 'Shop Owner',
          password: 'secure-password',
          setupCode: 'a'.repeat(32),
        },
      })
    })
    expect(mocks.signUp).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.queryByRole('option', { name: 'Admin (initial setup)' })).not.toBeInTheDocument()
  })

  it('does not offer admin registration after the one-time setup has been used', async () => {
    mocks.invoke.mockResolvedValue({ data: { available: false }, error: null })
    const user = userEvent.setup()
    renderLoginPage()

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('option', { name: 'Barber' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Admin (initial setup)' })).not.toBeInTheDocument()
  })
})
