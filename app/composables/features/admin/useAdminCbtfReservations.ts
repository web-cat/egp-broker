import { ref, watch } from 'vue'
import type { ApiResponse, ApiPagination } from '@@/shared/types/api'
import type { CbtfReservationDto } from '@@/shared/models/cbtf'
import type {
  CbtfAdminUpdateReservationInput,
  CbtfAdminBulkResyncResult
} from '@@/shared/schemas/cbtf.schema'

export interface UseAdminCbtfReservationsOptions {
  endpoint?: string
}

export function useAdminCbtfReservations(options: UseAdminCbtfReservationsOptions = {}) {
  const toast = useToast()
  const endpoint = options.endpoint || '/api/admin/cbtf/reservations'

  const search = ref('')
  const status = ref('ALL')
  const canvasSync = ref<'ALL' | 'SYNCED' | 'UNSYNCED'>('ALL')
  const startDateFrom = ref('')
  const startDateTo = ref('')
  const upcomingOnly = ref(true)
  const page = ref(1)
  const pageSize = ref(50)
  const bulkResyncing = ref(false)

  const reservations = ref<CbtfReservationDto[]>([])
  const pagination = ref<ApiPagination>({
    total: 0,
    page: 1,
    pageSize: 50,
    totalPages: 1
  })
  const loading = ref(false)
  const error = ref<Error | null>(null)

  const fetchReservations = async () => {
    loading.value = true
    error.value = null

    try {
      const params = new URLSearchParams()
      if (search.value.trim()) {
        params.append('search', search.value.trim())
      }
      if (status.value && status.value !== 'ALL') {
        params.append('status', status.value)
      }
      if (canvasSync.value && canvasSync.value !== 'ALL') {
        params.append('canvasSync', canvasSync.value)
      }
      if (startDateFrom.value) {
        params.append('from', new Date(startDateFrom.value).toISOString())
      }
      if (startDateTo.value) {
        params.append('to', new Date(startDateTo.value).toISOString())
      }
      if (upcomingOnly.value && !startDateFrom.value && !startDateTo.value) {
        params.append('upcomingOnly', 'true')
      } else {
        params.append('upcomingOnly', 'false')
      }

      params.append('page', String(page.value))
      params.append('pageSize', String(pageSize.value))

      const url = `${endpoint}?${params.toString()}`
      const res = await $fetch<ApiResponse<CbtfReservationDto[]>>(url)

      reservations.value = res.data || []
      pagination.value = res.pagination || {
        total: reservations.value.length,
        page: page.value,
        pageSize: pageSize.value,
        totalPages: Math.max(1, Math.ceil((reservations.value.length || 0) / pageSize.value))
      }
    } catch (err: any) {
      error.value = err
      toast.add({
        title: 'Failed to load reservations',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
    } finally {
      loading.value = false
    }
  }

  const updateReservation = async (id: string, updates: CbtfAdminUpdateReservationInput) => {
    try {
      const res = await $fetch<ApiResponse<CbtfReservationDto>>(
        `/api/admin/cbtf/reservations/${id}`,
        {
          method: 'PATCH',
          body: updates
        }
      )

      toast.add({
        title: 'Reservation Updated',
        description: 'Changes have been saved and synced to Canvas where applicable.',
        color: 'success'
      })

      await fetchReservations()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Update Failed',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const deleteReservation = async (id: string) => {
    try {
      await $fetch(`/api/admin/cbtf/reservations/${id}`, {
        method: 'DELETE'
      })

      toast.add({
        title: 'Reservation Deleted',
        description: 'Reservation was removed and Canvas assignment override was deleted.',
        color: 'success'
      })

      await fetchReservations()
    } catch (err: any) {
      toast.add({
        title: 'Deletion Failed',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const resyncCanvas = async (id: string) => {
    try {
      const res = await $fetch<ApiResponse<any> & { warning?: boolean; error?: boolean }>(
        `/api/proctor/reservations/${id}/resync-canvas`,
        {
          method: 'POST'
        }
      )

      if (res.warning) {
        toast.add({
          title: 'Canvas Sync Skipped',
          description: res.message || 'Canvas override could not be created for this reservation.',
          color: 'warning'
        })
      } else if (res.error) {
        toast.add({
          title: 'Canvas Sync Error',
          description: res.message || 'Failed to sync Canvas override.',
          color: 'error'
        })
      } else {
        toast.add({
          title: 'Canvas Override Synced',
          description: res.message || 'Canvas assignment override successfully updated.',
          color: 'success'
        })
      }

      await fetchReservations()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Sync Failed',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const bulkResyncUnsynced = async (): Promise<CbtfAdminBulkResyncResult> => {
    bulkResyncing.value = true
    try {
      const res = await $fetch<ApiResponse<CbtfAdminBulkResyncResult>>(
        '/api/admin/cbtf/reservations/resync-unsynced',
        {
          method: 'POST',
          body: {
            ...(search.value.trim() ? { search: search.value.trim() } : {}),
            ...(startDateFrom.value ? { from: new Date(startDateFrom.value).toISOString() } : {}),
            ...(startDateTo.value ? { to: new Date(startDateTo.value).toISOString() } : {}),
            upcomingOnly: upcomingOnly.value && !startDateFrom.value && !startDateTo.value
          }
        }
      )

      const summary = res.data
      toast.add({
        title: 'Bulk Canvas Resync Complete',
        description: `Checked ${summary.totalChecked}: ${summary.created} created, ${summary.updated} updated, ${summary.skipped} skipped, ${summary.errors} error(s).`,
        color: summary.errors > 0 ? 'warning' : 'success'
      })

      await fetchReservations()
      return summary
    } catch (err: any) {
      toast.add({
        title: 'Bulk Resync Failed',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
      throw err
    } finally {
      bulkResyncing.value = false
    }
  }

  const resetFilters = () => {
    search.value = ''
    status.value = 'ALL'
    canvasSync.value = 'ALL'
    startDateFrom.value = ''
    startDateTo.value = ''
    upcomingOnly.value = true
    page.value = 1
    fetchReservations()
  }

  // Watch page changes to trigger reload
  watch(page, () => {
    fetchReservations()
  })

  return {
    search,
    status,
    canvasSync,
    startDateFrom,
    startDateTo,
    upcomingOnly,
    page,
    pageSize,
    reservations,
    pagination,
    loading,
    bulkResyncing,
    error,
    fetchReservations,
    updateReservation,
    deleteReservation,
    resyncCanvas,
    bulkResyncUnsynced,
    resetFilters
  }
}
