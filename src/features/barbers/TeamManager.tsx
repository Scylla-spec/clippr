import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Pencil,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  useCreateUser,
  useDeleteUser,
  useTeamMembers,
  useToggleBarberActive,
  useUpdateTeamMember,
} from './useBarbers'
import type { Profile } from '@/lib/database.types'
import type { CreateUserFormData } from './user.schema'
import { useAuth } from '@/features/auth/useAuth'
import { formatDateInHarare } from '@/lib/dates'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorMessage } from '@/components/ui/ErrorMessage'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { CreateUserModal } from './CreateUserModal'

type TeamFilter = 'all' | 'active' | 'inactive' | 'barber' | 'admin'

const FILTER_OPTIONS: ReadonlyArray<{ value: TeamFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'barber', label: 'Barbers' },
  { value: 'admin', label: 'Admins' },
]

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'U'
  )
}

function EditTeamMemberModal({
  member,
  canChangeRole,
  isLoading,
  onClose,
  onSave,
}: {
  member: Profile | null
  canChangeRole: boolean
  isLoading: boolean
  onClose: () => void
  onSave: (payload: { id: string; full_name: string; role: Profile['role'] }) => Promise<void>
}) {
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<Profile['role']>('barber')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!member) return
    setFullName(member.full_name)
    setRole(member.role)
    setError('')
  }, [member])

  if (!member) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = fullName.trim()
    if (!trimmed) {
      setError('Full name is required')
      return
    }
    setError('')
    try {
      await onSave({ id: member.id, full_name: trimmed, role })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update team member')
    }
  }

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoading) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-member-title"
        className="w-full max-w-md rounded-ui-xl border border-border bg-surface p-6 shadow-ui-lg"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="edit-member-title" className="text-lg font-bold text-text">
              Edit Team Member
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">
              Update display name{canChangeRole ? ' or account role' : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close edit dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-text-muted hover:bg-page hover:text-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {error ? (
            <p
              role="alert"
              className="rounded-ui-md bg-status-danger-bg px-3 py-2 text-sm text-status-danger-text"
            >
              {error}
            </p>
          ) : null}

          <Input
            label="Full Name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            minLength={1}
            maxLength={100}
            required
          />

          <Field
            id="edit-member-role"
            label="Account role"
            hint={
              canChangeRole
                ? undefined
                : 'You cannot change your own role or demote the last active administrator.'
            }
          >
            <select
              id="edit-member-role"
              value={role}
              disabled={!canChangeRole || isLoading}
              onChange={(event) => setRole(event.target.value as Profile['role'])}
              className="block min-h-touch w-full rounded-ui-md border border-border bg-surface px-3 text-sm text-text shadow-ui-sm focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text disabled:cursor-not-allowed disabled:bg-page disabled:text-text-muted"
            >
              <option value="barber">Barber</option>
              <option value="admin">Administrator</option>
            </select>
          </Field>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isLoading} disabled={!fullName.trim()}>
              Save changes
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}

export function TeamManager() {
  const { user, refreshProfile } = useAuth()
  const { data: teamMembers, isLoading, error, refetch } = useTeamMembers()
  const createUser = useCreateUser()
  const toggleActive = useToggleBarberActive()
  const updateMember = useUpdateTeamMember()
  const deleteUser = useDeleteUser()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<TeamFilter>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [memberToEdit, setMemberToEdit] = useState<Profile | null>(null)
  const [memberToDeactivate, setMemberToDeactivate] = useState<Profile | null>(null)
  const [memberToDelete, setMemberToDelete] = useState<Profile | null>(null)

  const activeAdminCount = useMemo(
    () =>
      (teamMembers ?? []).filter((member) => member.role === 'admin' && member.is_active).length,
    [teamMembers],
  )

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (teamMembers ?? []).filter((member) => {
      if (filter === 'active' && !member.is_active) return false
      if (filter === 'inactive' && member.is_active) return false
      if (filter === 'barber' && member.role !== 'barber') return false
      if (filter === 'admin' && member.role !== 'admin') return false
      if (!term) return true
      return (
        member.full_name.toLowerCase().includes(term) || member.id.toLowerCase().includes(term)
      )
    })
  }, [teamMembers, filter, search])

  const handleCreate = async (formData: CreateUserFormData) => {
    await createUser.mutateAsync(formData)
  }

  const handleSaveEdit = async (payload: {
    id: string
    full_name: string
    role: Profile['role']
  }) => {
    await updateMember.mutateAsync(payload)
    if (payload.id === user?.id) {
      await refreshProfile()
    }
  }

  const isProtected = (member: Profile) => {
    const isSelf = member.id === user?.id
    const isLastActiveAdmin =
      member.role === 'admin' && member.is_active && activeAdminCount <= 1
    return { isSelf, isLastActiveAdmin, cannotDisableOrDelete: isSelf || isLastActiveAdmin }
  }

  const counts = useMemo(() => {
    const list = teamMembers ?? []
    return {
      total: list.length,
      active: list.filter((m) => m.is_active).length,
      barbers: list.filter((m) => m.role === 'barber').length,
      admins: list.filter((m) => m.role === 'admin').length,
    }
  }, [teamMembers])

  return (
    <div className="space-y-4">
      {/* Toolbar: stats + add button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <span className="rounded-full border border-border bg-surface px-3 py-1 font-medium text-text">
            {counts.total} total
          </span>
          <span className="rounded-full border border-border bg-surface px-3 py-1">
            {counts.active} active
          </span>
          <span className="rounded-full border border-border bg-surface px-3 py-1">
            {counts.barbers} {counts.barbers === 1 ? 'barber' : 'barbers'}
          </span>
          <span className="rounded-full border border-border bg-surface px-3 py-1">
            {counts.admins} {counts.admins === 1 ? 'admin' : 'admins'}
          </span>
        </div>
        <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add User
        </Button>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search team members"
            placeholder="Search by name or ID..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="block min-h-11 w-full rounded-ui-md border border-border bg-surface pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text"
          />
        </div>

        <div
          role="group"
          aria-label="Filter team members"
          className="flex flex-wrap gap-1.5"
        >
          {FILTER_OPTIONS.map(({ value, label }) => {
            const active = filter === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(value)}
                className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-sidebar bg-sidebar text-white dark:border-brand-500 dark:bg-brand-500 dark:text-on-brand'
                    : 'border-border bg-surface text-text-muted hover:bg-page hover:text-text'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      ) : error ? (
        <ErrorMessage
          message={error instanceof Error ? error.message : 'Failed to load team members'}
          onRetry={() => void refetch()}
        />
      ) : !teamMembers || teamMembers.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Users className="h-10 w-10 text-text-muted" aria-hidden="true" />}
              title="No team members added"
              description="Create an administrator or barber account to get started."
              action={
                <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
                  Add First User
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : filteredMembers.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Users className="h-10 w-10 text-text-muted" aria-hidden="true" />}
              title="No matching team members"
              description="Try a different search term or filter."
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredMembers.map((member) => {
            const { isSelf, isLastActiveAdmin, cannotDisableOrDelete } = isProtected(member)
            const lockReason = isSelf
              ? 'You cannot deactivate or delete your own account.'
              : isLastActiveAdmin
                ? 'Cannot remove the last active administrator.'
                : undefined

            return (
              <Card
                key={member.id}
                className={`transition-shadow hover:shadow-ui-md ${
                  !member.is_active ? 'opacity-70' : ''
                }`}
              >
                <CardBody className="flex h-full flex-col justify-between gap-4 p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        member.role === 'admin'
                          ? 'bg-brand-500 text-on-brand'
                          : 'bg-sidebar text-white dark:bg-surface-600'
                      }`}
                    >
                      {getInitials(member.full_name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate font-semibold leading-tight text-text">
                          {member.full_name}
                        </h3>
                        {isSelf ? <Badge variant="warning">You</Badge> : null}
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-text-muted">
                        {member.role === 'admin' ? (
                          <ShieldCheck className="h-3.5 w-3.5 text-brand-text" aria-hidden="true" />
                        ) : null}
                        <span>{member.role === 'admin' ? 'Administrator' : 'Barber'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">{member.id.slice(0, 8)}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-text-muted">
                        Joined {formatDateInHarare(member.created_at)}
                      </p>
                    </div>
                    <Badge variant={member.is_active ? 'success' : 'default'}>
                      {member.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => setMemberToEdit(member)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-ui-sm px-2.5 text-xs font-semibold text-text hover:bg-page"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={cannotDisableOrDelete && member.is_active}
                        title={member.is_active ? lockReason : 'Reactivate this account'}
                        onClick={() => {
                          if (member.is_active) {
                            setMemberToDeactivate(member)
                          } else {
                            void toggleActive.mutateAsync({ id: member.id, is_active: true })
                          }
                        }}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-ui-sm px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          member.is_active
                            ? 'text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40'
                            : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        {member.is_active ? 'Deactivate' : 'Activate'}
                      </button>

                      <button
                        type="button"
                        disabled={cannotDisableOrDelete}
                        title={lockReason ?? 'Delete this team member'}
                        aria-label={`Delete ${member.full_name}`}
                        onClick={() => setMemberToDelete(member)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-ui-sm px-2.5 text-xs font-semibold text-status-danger-text transition-colors hover:bg-status-danger-bg disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Modal */}
      <CreateUserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreate}
        isLoading={createUser.isPending}
      />

      {/* Edit Modal */}
      <EditTeamMemberModal
        member={memberToEdit}
        canChangeRole={
          memberToEdit ? !isProtected(memberToEdit).cannotDisableOrDelete : false
        }
        isLoading={updateMember.isPending}
        onClose={() => setMemberToEdit(null)}
        onSave={handleSaveEdit}
      />

      {/* Deactivate confirmation dialog */}
      <ConfirmDialog
        isOpen={Boolean(memberToDeactivate)}
        title={`Deactivate ${memberToDeactivate?.full_name ?? 'member'}?`}
        description="They will no longer be able to accept new bookings or sign in as active staff. You can reactivate them at any time."
        confirmLabel="Deactivate"
        variant="danger"
        isLoading={toggleActive.isPending}
        onConfirm={() => {
          if (!memberToDeactivate) return
          void toggleActive
            .mutateAsync({ id: memberToDeactivate.id, is_active: false })
            .then(() => setMemberToDeactivate(null))
        }}
        onCancel={() => setMemberToDeactivate(null)}
      />

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={Boolean(memberToDelete)}
        title={`Delete ${memberToDelete?.full_name ?? 'member'}?`}
        description="This permanently deletes their login and profile. If they have past bookings, deletion will be blocked so your records and reports stay intact — deactivate them instead."
        confirmLabel="Delete permanently"
        variant="danger"
        isLoading={deleteUser.isPending}
        onConfirm={() => {
          if (!memberToDelete) return
          void deleteUser
            .mutateAsync(memberToDelete.id)
            .then(() => setMemberToDelete(null))
            .catch(() => {
              // Error toast is already shown by the mutation.
            })
        }}
        onCancel={() => setMemberToDelete(null)}
      />
    </div>
  )
}
