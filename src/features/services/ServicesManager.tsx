import { useState } from 'react'
import { Banknote, Pencil, Plus, Power, Scissors, Timer } from 'lucide-react'
import {
  useServices,
  useCreateService,
  useUpdateService,
  useToggleServiceActive,
} from './useServices'
import type { Service } from '@/lib/database.types'
import type { ServiceFormData } from './service.schema'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorMessage } from '@/components/ui/ErrorMessage'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ServiceFormModal } from './ServiceFormModal'

export function ServicesManager() {
  const { data: services, isLoading, error, refetch } = useServices(true)
  const createService = useCreateService()
  const updateService = useUpdateService()
  const toggleActive = useToggleServiceActive()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [serviceToDeactivate, setServiceToDeactivate] = useState<Service | null>(null)

  const handleCreateOrUpdate = async (formData: ServiceFormData) => {
    if (editingService) {
      await updateService.mutateAsync({
        id: editingService.id,
        data: formData,
      })
    } else {
      await createService.mutateAsync(formData)
    }
  }

  const handleOpenCreate = () => {
    setEditingService(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (svc: Service) => {
    setEditingService(svc)
    setIsModalOpen(true)
  }

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">Services</h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage service offerings, durations, and prices.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenCreate}
          className="shrink-0 gap-2 px-4"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Service
        </Button>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      ) : error ? (
        <ErrorMessage
          message={error instanceof Error ? error.message : 'Failed to load services'}
          onRetry={() => void refetch()}
        />
      ) : !services || services.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Scissors className="h-10 w-10 text-slate-400" aria-hidden="true" />}
              title="No services configured"
              description="Add services such as Haircuts or Shaves so bookings can be created."
              action={
                <Button variant="primary" size="sm" onClick={handleOpenCreate}>
                  Create First Service
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <Card
              key={svc.id}
              className={`overflow-hidden border border-border transition-all hover:-translate-y-0.5 hover:shadow-ui-md ${
                !svc.is_active ? 'bg-slate-50/70 opacity-75 dark:bg-surface-800/50' : ''
              }`}
            >
              <CardBody className="flex h-full flex-col p-0">
                <div className="flex items-start justify-between gap-3 p-4 pb-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-surface-900 dark:text-white">
                      {svc.name}
                    </h3>
                    <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{svc.duration_min} min</span>
                      </span>
                      <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                        <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>${Number(svc.price).toFixed(2)}</span>
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      svc.is_active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-surface-700 dark:text-slate-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        svc.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    {svc.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-auto flex items-center justify-end gap-1 border-t border-slate-100 px-3 py-1.5 dark:border-surface-700">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(svc)}
                    className="flex min-h-11 items-center gap-1.5 rounded-ui-sm px-2.5 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/30"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (svc.is_active) {
                        setServiceToDeactivate(svc)
                      } else {
                        void toggleActive.mutateAsync({ id: svc.id, is_active: true })
                      }
                    }}
                    className={`flex min-h-11 items-center gap-1.5 rounded-ui-sm px-2.5 text-xs font-semibold ${
                      svc.is_active
                        ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30'
                        : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    {svc.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ServiceFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateOrUpdate}
        serviceToEdit={editingService}
        isLoading={createService.isPending || updateService.isPending}
      />

      {/* Deactivate confirmation dialog */}
      <ConfirmDialog
        isOpen={Boolean(serviceToDeactivate)}
        title="Deactivate Service"
        description={`Are you sure you want to deactivate "${serviceToDeactivate?.name}"? New bookings will not be able to choose this service.`}
        confirmLabel="Deactivate"
        variant="danger"
        isLoading={toggleActive.isPending}
        onConfirm={async () => {
          if (serviceToDeactivate) {
            await toggleActive.mutateAsync({
              id: serviceToDeactivate.id,
              is_active: false,
            })
            setServiceToDeactivate(null)
          }
        }}
        onCancel={() => setServiceToDeactivate(null)}
      />
    </div>
  )
}
