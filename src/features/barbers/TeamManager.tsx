import { useState } from 'react'
import { Users } from 'lucide-react'
import { useTeamMembers, useCreateUser, useToggleBarberActive } from './useBarbers'
import type { Profile } from '@/lib/database.types'
import type { CreateUserFormData } from './user.schema'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorMessage } from '@/components/ui/ErrorMessage'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CreateUserModal } from './CreateUserModal'

export function TeamManager() {
  const { data: teamMembers, isLoading, error, refetch } = useTeamMembers()
  const createUser = useCreateUser()
  const toggleActive = useToggleBarberActive()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [barberToDeactivate, setBarberToDeactivate] = useState<Profile | null>(null)

  const handleCreate = async (formData: CreateUserFormData) => {
    await createUser.mutateAsync(formData)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-surface-900 dark:text-white">Team members</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create administrator or barber accounts and manage barber availability.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
          + Add User
        </Button>
      </div>

      {isLoading ? (
        <div className="py-12 flex justify-center">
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
              icon={<Users className="h-10 w-10 text-slate-400" aria-hidden="true" />}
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
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teamMembers.map((member) => (
            <Card
              key={member.id}
              className={`transition-shadow hover:shadow-md ${
                !member.is_active ? 'opacity-60 bg-slate-50 dark:bg-surface-800/50' : ''
              }`}
            >
              <CardBody className="p-4 flex flex-col justify-between h-full space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-surface-900 dark:text-white leading-tight">
                      {member.full_name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {member.role === 'admin' ? 'Administrator' : 'Barber'} · ID:{' '}
                      <span className="font-mono text-[11px]">{member.id.slice(0, 8)}…</span>
                    </p>
                  </div>
                  <Badge variant={member.is_active ? 'success' : 'default'}>
                    {member.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-surface-700 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {member.role === 'admin'
                      ? 'Administrator account'
                      : member.is_active
                        ? 'Can accept bookings'
                        : 'Account deactivated'}
                  </span>

                  {member.role === 'barber' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (member.is_active) {
                          setBarberToDeactivate(member)
                        } else {
                          void toggleActive.mutateAsync({ id: member.id, is_active: true })
                        }
                      }}
                      className={`font-medium p-1 ${
                        member.is_active
                          ? 'text-red-600 hover:text-red-700 dark:text-red-400'
                          : 'text-green-600 hover:text-green-700 dark:text-green-400'
                      }`}
                    >
                      {member.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <CreateUserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreate}
        isLoading={createUser.isPending}
      />

      {/* Deactivate confirmation dialog */}
      <ConfirmDialog
        isOpen={Boolean(barberToDeactivate)}
        title="Deactivate Barber"
        description={`Are you sure you want to deactivate ${barberToDeactivate?.full_name}? They will immediately be logged out and cannot be assigned new bookings.`}
        confirmLabel="Deactivate Barber"
        variant="danger"
        isLoading={toggleActive.isPending}
        onConfirm={async () => {
          if (barberToDeactivate) {
            await toggleActive.mutateAsync({
              id: barberToDeactivate.id,
              is_active: false,
            })
            setBarberToDeactivate(null)
          }
        }}
        onCancel={() => setBarberToDeactivate(null)}
      />
    </div>
  )
}
