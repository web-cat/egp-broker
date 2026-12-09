import type { PassTypeData } from '@@/shared/models/pass'
import type { AssignmentRow } from '@@/shared/models/assignment'
import type { SyncStatusResponse } from '@@/shared/schemas/sync.schema'
import type { StudentRosterRow } from '@@/shared/models/teacher'
import type { CourseSectionRow } from '@@/shared/models/section'
import type { RosterSyncStatusData } from '@@/shared/models/course'
import type { ApiResponse } from '@@/shared/types/api'
import type {
  ResyncCbtfOverridesResponse,
  RepairCbtfTimezonesResponse,
  RepairCbtfRedemptionsResponse
} from '@@/shared/schemas/cbtf.schema'
import { useAdminCrud } from '~/composables/features/admin/useAdminCrud'

export const useTeacherDashboard = () => {
  const toast = useToast()

  // --- Pass Types Data ---
  const {
    data: passTypesData,
    status: passTypesStatus,
    editOpen: passTypeEditOpen,
    editingItem: editingPassType,
    tableKey: passTypesTableKey,
    openCreate: openPassTypeCreate,
    openEdit: openPassTypeEdit,
    onRowUpdated: onPassTypeRowUpdated,
    onItemCreated: onPassTypeItemCreated
  } = useAdminCrud<PassTypeData>('/api/me/pass-types')

  // --- Assignments Data ---
  const {
    data: assignmentsData,
    status: assignmentsStatus,
    editOpen: assignmentEditOpen,
    editingItem: editingAssignment,
    tableKey: assignmentsTableKey,
    refresh: refreshAssignments,
    openCreate: openAssignmentCreate,
    openEdit: openAssignmentEdit,
    onRowUpdated: onAssignmentRowUpdated,
    onItemCreated: onAssignmentItemCreated
  } = useAdminCrud<AssignmentRow>('/api/me/assignments')

  // --- Course Sections Data ---
  const {
    data: sectionsData,
    status: sectionsStatus,
    refresh: refreshSections
  } = useFetch<ApiResponse<CourseSectionRow[]>>('/api/me/sections', {
    lazy: true
  })

  // --- Student Roster Data ---
  const {
    data: studentsData,
    status: studentsStatus,
    refresh: refreshStudents
  } = useFetch<ApiResponse<StudentRosterRow[]>>('/api/me/students', {
    lazy: true
  })

  // --- Modal States for Drill-down ---
  const assignmentRedemptionsOpen = ref(false)
  const selectedAssignmentForRedemptions = ref<AssignmentRow | null>(null)

  const openAssignmentRedemptions = (assignment: AssignmentRow) => {
    selectedAssignmentForRedemptions.value = assignment
    assignmentRedemptionsOpen.value = true
  }

  const studentRedemptionsOpen = ref(false)
  const selectedStudentForRedemptions = ref<StudentRosterRow | null>(null)

  const openStudentRedemptions = (student: StudentRosterRow) => {
    selectedStudentForRedemptions.value = student
    studentRedemptionsOpen.value = true
  }

  // --- Roster Sync (NRPS) ---
  const route = useRoute()
  const router = useRouter()

  const { data: rosterSyncStatusData, refresh: refreshRosterSyncStatus } = useFetch<
    ApiResponse<RosterSyncStatusData>
  >('/api/me/course/roster-sync-status', {
    lazy: true,
    server: false
  })

  const isRosterSyncing = computed(() => rosterSyncStatusData.value?.data?.isSyncing ?? false)
  const lastRosterSyncAt = computed(
    () => rosterSyncStatusData.value?.data?.lastRosterSyncAt ?? null
  )
  const rosterSyncDetails = computed(() => rosterSyncStatusData.value?.data ?? null)
  const rosterSyncModalOpen = ref(false)

  if (route.query.sync === 'roster') {
    rosterSyncModalOpen.value = true
  }

  watch(isRosterSyncing, (syncing) => {
    if (syncing) {
      rosterSyncModalOpen.value = true
    }
  })

  const triggerManualRosterSync = async () => {
    try {
      await $fetch('/api/me/course/roster-sync', {
        method: 'POST'
      })
      rosterSyncModalOpen.value = true
      await refreshRosterSyncStatus()
    } catch (err: unknown) {
      const error = err as { data?: { message?: string; statusMessage?: string }; message?: string }
      toast.add({
        title: 'Sync failed',
        description:
          error.data?.message ||
          error.data?.statusMessage ||
          error.message ||
          'Failed to start roster sync',
        color: 'error'
      })
    }
  }

  const onRosterSynced = async () => {
    if (route.query.sync === 'roster') {
      const { sync: _ignoredSync, ...remainingQuery } = route.query
      router.replace({ query: remainingQuery })
    }
    await Promise.all([refreshRosterSyncStatus(), refreshStudents(), refreshSections()])
  }

  // --- Sync Logic ---
  const { data: syncStatus, refresh: refreshSyncStatus } = useFetch<{ data: SyncStatusResponse }>(
    '/api/me/sync-status',
    {
      lazy: true
    }
  )

  const canSync = computed(() => syncStatus.value?.data?.canSync ?? false)
  const hasApiKey = computed(() => syncStatus.value?.data?.hasApiKey ?? canSync.value)
  const isTokenExpired = computed(() => syncStatus.value?.data?.isExpired ?? false)
  const tokenExpiredAt = computed(() => syncStatus.value?.data?.expiredAt ?? null)
  const tokenError = computed(() => syncStatus.value?.data?.tokenError ?? null)
  const tokenUpdatedAt = computed(() => syncStatus.value?.data?.tokenUpdatedAt ?? null)
  const platformName = computed(() => syncStatus.value?.data?.platformName || 'Canvas')
  const syncing = ref(false)
  const apiKeyModalOpen = ref(false)
  const isSavingApiKey = ref(false)

  const openApiKeyModal = () => {
    apiKeyModalOpen.value = true
  }

  const closeApiKeyModal = () => {
    apiKeyModalOpen.value = false
  }

  const syncAssignments = async (promptConfirm = true) => {
    if (
      promptConfirm &&
      !confirm('This will fetch assignments from the LMS and update the list. Continue?')
    )
      return

    syncing.value = true
    try {
      const res = await $fetch<{ data: any[] }>('/api/me/assignments/sync', {
        method: 'POST'
      })

      // Update local data and re-fetch
      if (assignmentsData.value) {
        assignmentsData.value.data = res.data
      }
      await Promise.all([refreshAssignments(), refreshStudents(), refreshSections()])

      toast.add({
        title: 'Assignments synced',
        description: `Successfully synchronized ${res.data?.length ?? 0} assignment(s) from Canvas.`,
        color: 'success'
      })
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Sync failed',
        description: err.data?.message || err.data?.statusMessage || err.message,
        color: 'error'
      })
    } finally {
      syncing.value = false
    }
  }

  const saveApiKey = async (apiKey: string) => {
    isSavingApiKey.value = true
    try {
      await $fetch('/api/me/platform-key', {
        method: 'POST',
        body: { apiKey }
      })

      await refreshSyncStatus()
      apiKeyModalOpen.value = false

      toast.add({
        title: 'API key saved',
        description: 'Syncing is now enabled. Fetching assignments...',
        color: 'success'
      })

      // Automatically sync assignments after saving key without secondary confirmation prompt
      await syncAssignments(false)
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to save API key',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'An unexpected error occurred.',
        color: 'error'
      })
      throw err
    } finally {
      isSavingApiKey.value = false
    }
  }

  // --- Resync CBTF Overrides ---
  const resyncAssignmentCbtfOverrides = async (assignment: AssignmentRow) => {
    try {
      toast.add({
        title: 'Syncing Canvas Overrides',
        description: `Checking reservations for "${assignment.title || 'Assignment'}"...`,
        color: 'neutral'
      })

      const res = await $fetch<ApiResponse<ResyncCbtfOverridesResponse>>(
        `/api/me/assignments/${assignment.id}/cbtf-sync-overrides`,
        { method: 'POST' }
      )

      const data = res.data
      const totalChecked = data?.totalChecked ?? 0
      const changedOrCreated = data?.changedOrCreated ?? (data?.updated ?? 0) + (data?.created ?? 0)
      const resWord = totalChecked === 1 ? 'reservation' : 'reservations'
      const ovWord = changedOrCreated === 1 ? 'override' : 'overrides'

      let description = `Checked ${totalChecked} ${resWord}; ${changedOrCreated} ${ovWord} changed/created.`
      const notes: string[] = []
      if (data?.seatsReassigned && data.seatsReassigned > 0) {
        notes.push(
          `${data.seatsReassigned} ${data.seatsReassigned === 1 ? 'seat' : 'seats'} reassigned`
        )
      }
      if (data?.conflicts && data.conflicts > 0) {
        notes.push(`${data.conflicts} ${data.conflicts === 1 ? 'conflict' : 'conflicts'}`)
      }
      if (data?.errors && data.errors > 0) {
        notes.push(`${data.errors} failed`)
      }
      if (notes.length > 0) {
        description += ` (${notes.join(', ')})`
      }

      const hasWarning =
        (data?.errors && data.errors > 0) || (data?.conflicts && data.conflicts > 0)

      toast.add({
        title: 'Canvas Overrides Synced',
        description,
        color: hasWarning ? 'warning' : 'success'
      })
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to Sync Canvas Overrides',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'An unexpected error occurred while syncing overrides.',
        color: 'error'
      })
    }
  }

  // --- Admin-only CBTF Timezone Repair ---
  const repairAssignmentCbtfTimezones = async (assignment: AssignmentRow) => {
    try {
      toast.add({
        title: 'Repairing CBTF Timezones & Seats',
        description: `Analyzing and repairing pre-fix reservations for "${assignment.title || 'Assignment'}"...`,
        color: 'neutral'
      })

      const res = await $fetch<ApiResponse<RepairCbtfTimezonesResponse>>(
        `/api/me/assignments/${assignment.id}/cbtf-repair-timezone`,
        { method: 'POST' }
      )

      const data = res.data
      const totalChecked = data?.totalChecked ?? 0
      const totalRepaired = data?.totalRepaired ?? 0
      const resWord = totalChecked === 1 ? 'reservation' : 'reservations'

      let description = `Checked ${totalChecked} ${resWord}; ${totalRepaired} repaired.`
      const notes: string[] = []
      if (data?.seatsReassigned && data.seatsReassigned > 0) {
        notes.push(
          `${data.seatsReassigned} ${data.seatsReassigned === 1 ? 'seat' : 'seats'} reassigned`
        )
      }
      if (data?.alreadyCorrect && data.alreadyCorrect > 0) {
        notes.push(`${data.alreadyCorrect} already correct`)
      }
      if (data?.conflicts && data.conflicts > 0) {
        notes.push(`${data.conflicts} ${data.conflicts === 1 ? 'conflict' : 'conflicts'}`)
      }
      if (data?.errors && data.errors > 0) {
        notes.push(`${data.errors} failed`)
      }
      if (notes.length > 0) {
        description += ` (${notes.join(', ')})`
      }

      const hasWarning =
        (data?.errors && data.errors > 0) || (data?.conflicts && data.conflicts > 0)

      toast.add({
        title: 'CBTF Timezones Repaired',
        description,
        color: hasWarning ? 'warning' : 'success'
      })
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to Repair CBTF Timezones',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'An unexpected error occurred while repairing timezones.',
        color: 'error'
      })
    }
  }

  // --- Admin-only CBTF Pass Redemptions Repair ---
  const repairAssignmentCbtfPassRedemptions = async (assignment: AssignmentRow) => {
    try {
      toast.add({
        title: 'Repairing Pass Redemptions',
        description: `Analyzing and repairing pass redemption dates for "${assignment.title || 'Assignment'}"...`,
        color: 'neutral'
      })

      const res = await $fetch<ApiResponse<RepairCbtfRedemptionsResponse>>(
        `/api/me/assignments/${assignment.id}/cbtf-repair-redemptions`,
        { method: 'POST' }
      )

      const data = res.data
      const totalChecked = data?.totalChecked ?? 0
      const totalRepaired = data?.totalRepaired ?? 0
      const redWord = totalChecked === 1 ? 'redemption' : 'redemptions'

      let description = `Checked ${totalChecked} ${redWord}; ${totalRepaired} repaired.`
      const notes: string[] = []
      if (data?.alreadyCorrect && data.alreadyCorrect > 0) {
        notes.push(`${data.alreadyCorrect} already correct`)
      }
      if (data?.errors && data.errors > 0) {
        notes.push(`${data.errors} failed`)
      }
      if (notes.length > 0) {
        description += ` (${notes.join(', ')})`
      }

      const hasWarning = !!(data?.errors && data.errors > 0)

      toast.add({
        title: 'Pass Redemptions Repaired',
        description,
        color: hasWarning ? 'warning' : 'success'
      })
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to Repair Pass Redemptions',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'An unexpected error occurred while repairing pass redemptions.',
        color: 'error'
      })
    }
  }

  // --- PassPort Sync ---
  const resyncAssignmentPassPort = async (assignment: AssignmentRow) => {
    try {
      toast.add({
        title: 'Syncing PassPort',
        description: `Sending pass redemptions for "${assignment.title || 'Assignment'}"...`,
        color: 'neutral'
      })

      const res = await $fetch<
        ApiResponse<{ syncedCount: number; totalCount: number; failedCount: number }>
      >(`/api/me/assignments/${assignment.id}/passport-sync`, {
        method: 'POST'
      })

      const data = res.data
      const syncedCount = data?.syncedCount ?? 0
      const totalCount = data?.totalCount ?? 0
      const failedCount = data?.failedCount ?? 0

      if (failedCount > 0) {
        toast.add({
          title: 'PassPort Sync Completed with Errors',
          description: `Synced ${syncedCount} of ${totalCount} redemption(s) to ${assignment.toolName || 'tool'}. (${failedCount} failed)`,
          color: 'warning'
        })
      } else {
        toast.add({
          title: 'PassPort Sync Succeeded',
          description: `Successfully sent ${syncedCount} pass redemption date value(s) to ${assignment.toolName || 'external tool'}.`,
          color: 'success'
        })
      }
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to Sync PassPort',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'Failed to sync with external tool',
        color: 'error'
      })
    }
  }

  const downloadAssignmentCsv = async (
    assignment: AssignmentRow,
    opts: {
      endpoint: string
      suffix: string
      successTitle: string
      errorFallback: string
    }
  ) => {
    try {
      const blob = await $fetch<Blob>(opts.endpoint, {
        responseType: 'blob'
      })

      const slug = (assignment.title || 'assignment')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
      const filename = `${slug || 'assignment'}-${opts.suffix}.csv`

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.add({
        title: opts.successTitle,
        description: `Downloaded CSV for "${assignment.title || 'Assignment'}".`,
        color: 'success'
      })
    } catch (err: any) {
      console.error(err)
      toast.add({
        title: 'Export Failed',
        description:
          err?.data?.statusMessage || err?.data?.message || err?.message || opts.errorFallback,
        color: 'error'
      })
    }
  }

  const exportAssignmentInterviews = (assignment: AssignmentRow) =>
    downloadAssignmentCsv(assignment, {
      endpoint: `/api/me/assignments/${assignment.id}/interviews/export`,
      suffix: 'interviews',
      successTitle: 'Interview Data Exported',
      errorFallback: 'Could not export interview reservations.'
    })

  const exportAssignmentPasses = (assignment: AssignmentRow) =>
    downloadAssignmentCsv(assignment, {
      endpoint: `/api/me/assignments/${assignment.id}/passes/export`,
      suffix: 'passes',
      successTitle: 'Pass Data Exported',
      errorFallback: 'Could not export pass redemptions.'
    })

  const toggleAssignmentPublish = async (assignment: AssignmentRow) => {
    try {
      const newPublished = !assignment.published
      await $fetch(`/api/me/assignments/${assignment.id}`, {
        method: 'PATCH',
        body: { published: newPublished }
      })
      assignment.published = newPublished
      toast.add({
        title: newPublished ? 'Assignment Published' : 'Assignment Unpublished',
        description: `"${assignment.title || 'Assignment'}" is now ${newPublished ? 'visible' : 'hidden'} to students.`,
        color: 'success'
      })
    } catch (err: any) {
      console.error(err)
      if (err?.statusCode === 401 || err?.data?.statusCode === 401) {
        await refreshSyncStatus()
      }
      toast.add({
        title: 'Failed to update assignment',
        description:
          err.data?.statusMessage ||
          err.data?.message ||
          err.message ||
          'Failed to update assignment visibility',
        color: 'error'
      })
    }
  }

  const deletePassType = async (id: string) => {
    await $fetch(`/api/me/pass-types/${id}`, { method: 'DELETE' })
    await onPassTypeItemCreated()
  }

  return {
    // Pass Types
    passTypesData,
    passTypesStatus,
    passTypeEditOpen,
    editingPassType,
    passTypesTableKey,
    openPassTypeCreate,
    openPassTypeEdit,
    onPassTypeRowUpdated,
    onPassTypeItemCreated,

    // Assignments
    assignmentsData,
    assignmentsStatus,
    assignmentEditOpen,
    editingAssignment,
    assignmentsTableKey,
    openAssignmentCreate,
    openAssignmentEdit,
    onAssignmentRowUpdated,
    onAssignmentItemCreated,

    // Course Sections
    sectionsData,
    sectionsStatus,
    refreshSections,

    // Student Roster
    studentsData,
    studentsStatus,
    refreshStudents,

    // Drill-down Modal States & Handlers
    assignmentRedemptionsOpen,
    selectedAssignmentForRedemptions,
    openAssignmentRedemptions,
    studentRedemptionsOpen,
    selectedStudentForRedemptions,
    openStudentRedemptions,

    // Roster Sync (NRPS)
    rosterSyncModalOpen,
    isRosterSyncing,
    lastRosterSyncAt,
    rosterSyncDetails,
    triggerManualRosterSync,
    onRosterSynced,

    // Sync & API Key
    canSync,
    hasApiKey,
    isTokenExpired,
    tokenExpiredAt,
    tokenError,
    tokenUpdatedAt,
    platformName,
    syncing,
    apiKeyModalOpen,
    isSavingApiKey,
    openApiKeyModal,
    closeApiKeyModal,
    saveApiKey,
    syncAssignments,

    // CBTF & PassPort Actions
    resyncAssignmentCbtfOverrides,
    repairAssignmentCbtfTimezones,
    repairAssignmentCbtfPassRedemptions,
    resyncAssignmentPassPort,
    exportAssignmentInterviews,
    exportAssignmentPasses,

    // Assignment & Pass Type Mutations
    toggleAssignmentPublish,
    deletePassType
  }
}
