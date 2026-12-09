import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { ApiResponse } from '@@/shared/types/api'
import type { ShiftImpactSummary } from '@@/shared/schemas/gta-interview.schema'

export interface GtaShiftUser {
  id: string
  firstName: string
  lastName: string
  email: string
  avatarUrl?: string | null
}

export interface GtaShiftItem {
  id: string
  courseId: string
  userId: string
  date: string
  startTime: string
  endTime: string
  location?: string | null
  interviewLeadTimeMinutes?: number | null
  bookedSlots?: number
  totalSlots?: number
  user: GtaShiftUser
}

export interface CourseGtaUser {
  id: string
  firstName: string
  lastName: string
  email: string
  avatarUrl: string | null
  role?: string
  shiftDefinition?: string | null
  interviewLocation?: string | null
  interviewLeadTimeMinutes?: number | null
}

export const useTeacherGtaShifts = (courseIdRef: MaybeRefOrGetter<string | null | undefined>) => {
  const toast = useToast()

  const courseId = computed(() => toValue(courseIdRef) || '')

  // --- Fetch Shifts ---
  const {
    data: shiftsData,
    status: shiftsStatus,
    refresh: refreshShifts
  } = useFetch<ApiResponse<GtaShiftItem[]>>(
    () => (courseId.value ? `/api/me/courses/${courseId.value}/gta-shifts` : ''),
    {
      lazy: true,
      immediate: !!courseId.value
    }
  )

  const shifts = computed(() => shiftsData.value?.data || [])

  // --- Fetch GTAs ---
  const {
    data: gtasData,
    status: gtasStatus,
    refresh: refreshGtas
  } = useFetch<ApiResponse<CourseGtaUser[]>>(
    () => (courseId.value ? `/api/me/courses/${courseId.value}/gtas` : ''),
    {
      lazy: true,
      immediate: !!courseId.value
    }
  )

  const gtas = computed(() => gtasData.value?.data || [])

  // --- Shift Actions ---
  const createShift = async (payload: {
    userId: string
    date: string
    startTime: string
    endTime: string
    location?: string | null
    interviewLeadTimeMinutes?: string | number | null
  }) => {
    if (!courseId.value) return
    try {
      const res = await $fetch<ApiResponse<any>>(`/api/me/courses/${courseId.value}/gta-shifts`, {
        method: 'POST',
        body: {
          courseId: courseId.value,
          ...payload
        }
      })
      toast.add({
        title: 'TA Shift Created',
        description: 'Successfully scheduled TA shift.',
        color: 'success'
      })
      await refreshShifts()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Create Shift',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const updateShift = async (
    id: string,
    payload: {
      userId?: string
      date?: string
      startTime?: string
      endTime?: string
      location?: string | null
      interviewLeadTimeMinutes?: string | number | null
    }
  ) => {
    if (!courseId.value) return
    try {
      const res = await $fetch<ApiResponse<any>>(
        `/api/me/courses/${courseId.value}/gta-shifts/${id}`,
        {
          method: 'PATCH',
          body: payload
        }
      )
      toast.add({
        title: 'Shift Updated',
        description: 'Successfully updated shift details.',
        color: 'success'
      })
      await refreshShifts()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Update Shift',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const deleteShift = async (id: string) => {
    if (!courseId.value) return
    try {
      const res = await $fetch<ApiResponse<{ success: boolean; impact: any }>>(
        `/api/me/courses/${courseId.value}/gta-shifts/${id}`,
        {
          method: 'DELETE'
        }
      )
      toast.add({
        title: 'Shift Deleted',
        color: 'info'
      })
      await refreshShifts()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Delete Shift',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const previewShiftImpact = async (
    id: string,
    payload?: {
      userId?: string
      date?: string
      startTime?: string
      endTime?: string
      isDelete?: boolean
    }
  ): Promise<ShiftImpactSummary> => {
    if (!courseId.value) return { rescheduled: [], cancelled: [] }
    try {
      const res = await $fetch<ShiftImpactSummary>(
        `/api/me/courses/${courseId.value}/gta-shifts/${id}/preview`,
        {
          method: 'POST',
          body: payload || {}
        }
      )
      return res
    } catch (err: any) {
      toast.add({
        title: 'Failed to Check Shift Impact',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const getShiftDetails = async (id: string) => {
    if (!courseId.value) return null
    try {
      const res = await $fetch<ApiResponse<any>>(
        `/api/me/courses/${courseId.value}/gta-shifts/${id}/details`
      )
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Load Shift Details',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const rescheduleInterview = async (interviewId: string, targetGtaId?: string) => {
    if (!courseId.value) return null
    try {
      const res = await $fetch<ApiResponse<any>>(
        `/api/me/courses/${courseId.value}/interviews/${interviewId}/reschedule`,
        {
          method: 'POST',
          body: { targetGtaId }
        }
      )
      toast.add({
        title: 'Interview Rescheduled',
        description: `Successfully reassigned to ${res.data?.newGta?.name || 'new TA'}.`,
        color: 'success'
      })
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Reschedule Failed',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const cancelInterview = async (interviewId: string) => {
    if (!courseId.value) return null
    try {
      const res = await $fetch<ApiResponse<any>>(
        `/api/me/courses/${courseId.value}/interviews/${interviewId}/cancel`,
        {
          method: 'POST'
        }
      )
      toast.add({
        title: 'Interview Cancelled',
        description: 'Successfully cancelled student appointment.',
        color: 'info'
      })
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Cancel Failed',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const batchGenerateShifts = async (payload: {
    userId: string
    startDate: string
    endDate: string
    shifts: Array<{ dayOfWeek: number; startTime: string; endTime: string }>
    location?: string | null
    shiftDefinition?: string
  }) => {
    if (!courseId.value) return
    try {
      const res = await $fetch<ApiResponse<{ count: number; shifts: any[] }>>(
        `/api/me/courses/${courseId.value}/gta-shifts/batch`,
        {
          method: 'POST',
          body: payload
        }
      )
      toast.add({
        title: 'Weekly Shifts Generated',
        description: `Successfully scheduled ${res.data?.count || 0} shift instances.`,
        color: 'success'
      })
      if (payload.shiftDefinition) {
        const target = gtas.value.find((g) => g.id === payload.userId)
        if (target) {
          target.shiftDefinition = payload.shiftDefinition
        }
      }
      await refreshShifts()
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Generate Weekly Shifts',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const saveGtaShiftDefinition = async (gtaId: string, shiftDefinition: string) => {
    if (!courseId.value || !gtaId) return
    try {
      const res = await $fetch<ApiResponse<{ shiftDefinition: string }>>(
        `/api/me/courses/${courseId.value}/gtas/${gtaId}/shift-definition`,
        {
          method: 'PUT',
          body: { shiftDefinition }
        }
      )
      const target = gtas.value.find((g) => g.id === gtaId)
      if (target) {
        target.shiftDefinition = res.data?.shiftDefinition ?? shiftDefinition
      }
      return res.data
    } catch (err: any) {
      toast.add({
        title: 'Failed to Save Shift Definition',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const updateInterviewLocation = async (newLocation: string | null) => {
    if (!courseId.value) return null
    try {
      const trimmed = newLocation?.trim() || null
      const res = await $fetch<ApiResponse<{ interviewLocation: string | null }>>(
        `/api/me/courses/${courseId.value}`,
        {
          method: 'PATCH',
          body: {
            interviewLocation: trimmed
          }
        }
      )
      toast.add({
        title: 'Interview Location Saved',
        description: 'Updated course TA interview meeting location.',
        color: 'success'
      })
      return res.data?.interviewLocation ?? trimmed
    } catch (err: any) {
      toast.add({
        title: 'Failed to Save Location',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const updateStaffInterviewLocation = async (gtaId: string, interviewLocation: string | null) => {
    if (!courseId.value || !gtaId) return null
    try {
      const trimmed = interviewLocation?.trim() || null
      const res = await $fetch<ApiResponse<{ interviewLocation: string | null }>>(
        `/api/me/courses/${courseId.value}/gtas/${gtaId}/location`,
        {
          method: 'PUT',
          body: { interviewLocation: trimmed }
        }
      )
      const target = gtas.value.find((g) => g.id === gtaId)
      if (target) {
        target.interviewLocation = res.data?.interviewLocation ?? trimmed
      }
      toast.add({
        title: 'Staff Location Saved',
        description: 'Updated default interview location for this staff member.',
        color: 'success'
      })
      return res.data?.interviewLocation ?? trimmed
    } catch (err: any) {
      toast.add({
        title: 'Failed to Save Staff Location',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const updateCourseInterviewLeadTime = async (
    interviewLeadTime: string | number | null
  ): Promise<number | null> => {
    if (!courseId.value) return null
    try {
      const res = await $fetch<ApiResponse<{ interviewLeadTimeMinutes: number | null }>>(
        `/api/me/courses/${courseId.value}`,
        {
          method: 'PATCH',
          body: {
            interviewLeadTimeMinutes: interviewLeadTime
          }
        }
      )
      toast.add({
        title: 'Interview Lead Time Saved',
        description: 'Updated course TA interview lead time.',
        color: 'success'
      })
      return res.data?.interviewLeadTimeMinutes ?? null
    } catch (err: any) {
      toast.add({
        title: 'Failed to Save Lead Time',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  const updateStaffInterviewLeadTime = async (
    gtaId: string,
    interviewLeadTime: string | number | null
  ): Promise<number | null> => {
    if (!courseId.value || !gtaId) return null
    try {
      const res = await $fetch<ApiResponse<{ interviewLeadTimeMinutes: number | null }>>(
        `/api/me/courses/${courseId.value}/gtas/${gtaId}/lead-time`,
        {
          method: 'PUT',
          body: { interviewLeadTimeMinutes: interviewLeadTime }
        }
      )
      const saved = res.data?.interviewLeadTimeMinutes ?? null
      const target = gtas.value.find((g) => g.id === gtaId)
      if (target) {
        target.interviewLeadTimeMinutes = saved
      }
      toast.add({
        title: 'Staff Lead Time Saved',
        description: 'Updated default interview lead time for this staff member.',
        color: 'success'
      })
      return saved
    } catch (err: any) {
      toast.add({
        title: 'Failed to Save Staff Lead Time',
        description: err.data?.statusMessage || err.data?.message || err.message,
        color: 'error'
      })
      throw err
    }
  }

  return {
    shifts,
    shiftsStatus,
    gtas,
    gtasStatus,
    refreshShifts,
    refreshGtas,
    createShift,
    updateShift,
    deleteShift,
    previewShiftImpact,
    batchGenerateShifts,
    saveGtaShiftDefinition,
    updateInterviewLocation,
    updateStaffInterviewLocation,
    updateCourseInterviewLeadTime,
    updateStaffInterviewLeadTime,
    getShiftDetails,
    rescheduleInterview,
    cancelInterview
  }
}
