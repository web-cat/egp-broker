<template>
  <div class="space-y-4 pt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
      <div>
        <h3 class="text-lg font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
          <UIcon name="i-lucide-user-check" class="w-5 h-5 text-primary-500" />
          TA Interviews &amp; Shifts
        </h3>
        <p class="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
          Configure interview meeting location and manage weekly shifts for Teaching Assistants.
        </p>
      </div>
      <div class="flex items-center flex-wrap gap-2">
        <UButton
          to="/interviews"
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-external-link"
          label="Interview Console"
        />
        <UButton
          color="primary"
          variant="subtle"
          size="sm"
          icon="i-lucide-calendar-days"
          label="Weekly Schedule Builder"
          @click="openWeeklyModal"
        />
        <UButton
          color="primary"
          size="sm"
          icon="i-lucide-plus"
          label="Add Shift"
          @click="openAddShiftModal"
        />
      </div>
    </div>

    <!-- Course Location & Lead Time Card -->
    <div
      class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm divide-y divide-neutral-200 dark:divide-neutral-800"
    >
      <!-- TA Interview Location -->
      <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start gap-3">
          <div class="p-2 rounded-lg bg-primary-50 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400 mt-0.5 sm:mt-0">
            <UIcon name="i-lucide-map-pin" class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <span class="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
              TA Interview Location
            </span>
            <div v-if="!isEditingLocation" class="flex items-center gap-2">
              <p v-if="interviewLocation" class="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                {{ interviewLocation }}
              </p>
              <p v-else class="text-xs italic text-neutral-400 dark:text-neutral-500">
                No specific location set — students will see a default location notice.
              </p>
            </div>
            <div v-else class="flex items-center gap-2 pt-1">
              <UInput
                v-model="localLocation"
                data-testid="location-input"
                size="xs"
                placeholder="e.g., McBryde 106 or Zoom Link"
                class="w-64 sm:w-80"
              />
              <UButton
                data-testid="save-location-btn"
                size="sm"
                color="primary"
                label="Save"
                :loading="isSavingLocation"
                @click="handleSaveLocation"
              />
              <UButton
                size="sm"
                color="neutral"
                variant="ghost"
                label="Cancel"
                @click="cancelEditLocation"
              />
            </div>
          </div>
        </div>

        <div v-if="!isEditingLocation">
          <UButton
            data-testid="edit-location-btn"
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-lucide-pencil"
            label="Change Location"
            @click="startEditLocation"
          />
        </div>
      </div>

      <!-- Course Scheduling Lead Time -->
      <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start gap-3">
          <div class="p-2 rounded-lg bg-primary-50 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400 mt-0.5 sm:mt-0">
            <UIcon name="i-lucide-clock" class="w-5 h-5" />
          </div>
          <div class="space-y-0.5">
            <span class="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
              Scheduling Lead Time
            </span>
            <div v-if="!isEditingLeadTime" class="flex items-center gap-2">
              <p class="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                {{
                  interviewLeadTimeMinutes !== null && interviewLeadTimeMinutes !== undefined
                    ? formatLeadTimeMinutes(interviewLeadTimeMinutes)
                    : `${formatLeadTimeMinutes(DEFAULT_INTERVIEW_LEAD_TIME_MINUTES)} (default)`
                }}
              </p>
            </div>
            <div v-else class="flex items-center gap-2 pt-1">
              <UInput
                v-model="localLeadTime"
                data-testid="lead-time-input"
                size="xs"
                placeholder="e.g. 2h, 1.5h, 15m, 0"
                class="w-48 sm:w-64"
              />
              <UButton
                data-testid="save-lead-time-btn"
                size="sm"
                color="primary"
                label="Save"
                :loading="isSavingLeadTime"
                @click="handleSaveLeadTime"
              />
              <UButton
                size="sm"
                color="neutral"
                variant="ghost"
                label="Cancel"
                @click="cancelEditLeadTime"
              />
            </div>
          </div>
        </div>

        <div v-if="!isEditingLeadTime">
          <UButton
            data-testid="edit-lead-time-btn"
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-lucide-pencil"
            label="Change Lead Time"
            @click="startEditLeadTime"
          />
        </div>
      </div>
    </div>

    <!-- Shifts Filter Bar (GTA, Date Range: From / To) -->
    <UCard :ui="{ body: 'p-4 sm:p-4' }">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <!-- GTA Filter -->
        <div>
          <label class="block text-xs font-semibold text-neutral-500 mb-1">Teaching Assistant</label>
          <USelect
            v-model="filterGta"
            :items="gtaFilterOptions"
            value-key="value"
            class="w-full"
            aria-label="Filter shifts by teaching assistant"
          />
        </div>

        <!-- Date Range: From -->
        <div>
          <label class="block text-xs font-semibold text-neutral-500 mb-1">Date From</label>
          <UInput
            v-model="filterStartDate"
            type="date"
            class="w-full"
            aria-label="Filter shifts from date"
          />
        </div>

        <!-- Date Range: To -->
        <div>
          <label class="block text-xs font-semibold text-neutral-500 mb-1">Date To</label>
          <UInput
            v-model="filterEndDate"
            type="date"
            class="w-full"
            aria-label="Filter shifts to date"
          />
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs">
        <div class="flex items-center gap-2 text-neutral-500">
          <span v-if="activeFilterCount > 0" class="flex items-center gap-1.5 font-medium text-primary-600 dark:text-primary-400">
            <UIcon name="i-lucide-filter" class="w-3.5 h-3.5" />
            {{ activeFilterCount }} active filter{{ activeFilterCount === 1 ? '' : 's' }}
          </span>
          <span v-else>No filters applied</span>
        </div>

        <div class="flex items-center gap-2">
          <UButton
            variant="outline"
            color="neutral"
            size="sm"
            icon="i-lucide-rotate-ccw"
            label="Reset Filters"
            :disabled="activeFilterCount === 0"
            @click="resetFilters"
          />
          <UButton
            icon="i-lucide-refresh-cw"
            variant="ghost"
            color="neutral"
            size="sm"
            title="Refresh shifts"
            aria-label="Refresh shifts"
            :loading="shiftsStatus === 'pending'"
            @click="() => refreshShifts()"
          />
        </div>
      </div>
    </UCard>

    <!-- Shifts BaseDataTable -->
    <BaseDataTable
      :data="filteredShifts"
      :columns="shiftColumns"
      :loading="shiftsStatus === 'pending'"
      :row-class="shiftRowClass"
      empty-icon="i-lucide-calendar-x"
      :empty-text="activeFilterCount > 0 ? 'No TA shifts match your active filters.' : 'No TA shifts scheduled yet. Use the Weekly Schedule Builder or Add Shift.'"
    />

    <!-- Modal: Weekly Schedule Builder -->
    <UModal
      v-model:open="showWeeklyModal"
      title="Weekly Schedule Builder for TAs"
      :ui="{ content: 'sm:max-w-2xl' }"
    >
      <template #body>
        <div class="space-y-4">
          <p class="text-xs text-neutral-500">
            Enter a TA's recurring weekly shift pattern using natural text (or the slot
            builder) and generate concrete shift records across any date range.
          </p>

          <!-- Select Target GTA -->
          <UFormField label="Select Staff Member" required>
            <USelect
              v-model="weeklyGtaId"
              :items="gtaSelectOptions"
              placeholder="Choose a Teaching Assistant or Instructor..."
              class="w-full"
            />
          </UFormField>

          <!-- Personal Default Location -->
          <UFormField
            label="Staff Member Default Location (Optional)"
            help="Overrides the course-wide interview location for this person's appointments."
          >
            <div class="flex items-center gap-2">
              <UInput
                v-model="weeklyStaffLocation"
                :placeholder="interviewLocation ? `Default: ${interviewLocation}` : 'e.g. Torgersen 2160 or Zoom link'"
                class="flex-1"
              />
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                label="Save Default"
                :loading="isSavingStaffLocation"
                @click="handleSaveWeeklyStaffLocation"
              />
            </div>
          </UFormField>

          <!-- Personal Default Lead Time -->
          <UFormField
            label="Staff Member Default Lead Time (Optional)"
            help="Overrides the course-wide scheduling lead time (e.g. 2h, 1.5h, 15m, 0). Leave blank to inherit."
          >
            <div class="flex items-center gap-2">
              <UInput
                v-model="weeklyStaffLeadTime"
                :placeholder="courseLeadTimeDisplayPlaceholder"
                class="flex-1"
              />
              <UButton
                color="neutral"
                variant="outline"
                size="sm"
                label="Save Lead Time"
                :loading="isSavingStaffLeadTime"
                @click="handleSaveWeeklyStaffLeadTime"
              />
            </div>
          </UFormField>

          <!-- Smart Text / Fast Entry -->
          <div
            class="space-y-1.5 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50"
          >
            <div class="flex items-center justify-between">
              <label class="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Paste / Fast Text Entry
              </label>
              <span class="text-[11px] text-neutral-400">
                Parses days &amp; times automatically
              </span>
            </div>
            <UTextarea
              v-model="weeklyRawText"
              rows="2"
              class="font-mono text-xs w-full"
              placeholder="Mon 2:00–5:00 PM (3.0h), Wed 9:00–11:30 AM (2.5h), Fri 9:00–11:30 AM (2.5h)"
              @input="handleWeeklyTextChange"
            />
            <div class="flex justify-end">
              <UButton
                size="sm"
                variant="subtle"
                color="neutral"
                icon="i-lucide-sparkles"
                label="Parse Text into Slots"
                @click="handleWeeklyTextChange"
              />
            </div>
          </div>

          <!-- Interactive Slot Editor -->
          <div class="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Configured Weekly Slots
              </span>
              <div class="flex items-center gap-2">
                <UBadge color="primary" variant="subtle" size="sm">
                  Total: {{ weeklyTotalHours }} hrs / week
                </UBadge>
                <UButton
                  size="sm"
                  variant="outline"
                  color="primary"
                  icon="i-lucide-plus"
                  label="Add Slot"
                  @click="addWeeklySlot"
                />
              </div>
            </div>

            <div
              v-if="weeklySlots.length === 0"
              class="p-4 text-center border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg"
            >
              <p class="text-xs text-neutral-500">
                No slots configured yet. Paste shift text above or click "+ Add Slot" to build manually.
              </p>
            </div>

            <div v-else class="space-y-2 max-h-56 overflow-y-auto pr-1">
              <div
                v-for="(slot, idx) in weeklySlots"
                :key="idx"
                class="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
              >
                <div class="w-36">
                  <USelect
                    v-model="slot.dayOfWeek"
                    :items="dayOfWeekOptions"
                    class="w-full text-xs"
                  />
                </div>
                <div class="flex items-center gap-1.5 flex-1 min-w-[210px]">
                  <UInput v-model="slot.startTime" type="time" class="w-28 text-xs font-mono" />
                  <span class="text-xs text-neutral-400">to</span>
                  <UInput v-model="slot.endTime" type="time" class="w-28 text-xs font-mono" />
                </div>
                <div class="flex items-center gap-2">
                  <UBadge color="neutral" variant="subtle" size="sm">
                    {{ calculateSlotDuration(slot.startTime, slot.endTime) }}h
                  </UBadge>
                  <UButton
                    color="error"
                    variant="ghost"
                    size="sm"
                    icon="i-lucide-trash-2"
                    @click="removeWeeklySlot(idx)"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Target Date Range -->
          <div class="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <div class="flex items-center justify-between">
              <label class="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Target Date Range
              </label>
              <div class="flex items-center gap-1">
                <UButton
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  label="Next 4 Weeks"
                  @click="setPresetWeeks(4)"
                />
                <UButton
                  size="sm"
                  variant="ghost"
                  color="neutral"
                  label="Full Term (15 Wks)"
                  @click="setPresetWeeks(15)"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <BaseFormInput
                v-model="weeklyStartDate"
                name="weeklyStartDate"
                label="Start Date"
                type="date"
              />
              <BaseFormInput
                v-model="weeklyEndDate"
                name="weeklyEndDate"
                label="End Date"
                type="date"
              />
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton
            color="neutral"
            variant="outline"
            label="Cancel"
            @click="showWeeklyModal = false"
          />
          <UButton
            color="primary"
            icon="i-lucide-calendar-plus"
            label="Generate &amp; Publish Shifts"
            :loading="isGeneratingShifts"
            :disabled="!weeklyGtaId || !weeklyStartDate || !weeklyEndDate || weeklySlots.length === 0"
            @click="handleBatchGenerate"
          />
        </div>
      </template>
    </UModal>

    <!-- Modal: Add Single Shift -->
    <UModal v-model:open="showAddShiftModal" title="Schedule Single TA Shift">
      <template #body>
        <div class="space-y-4">
          <UFormField label="Select TA" required>
            <USelect
              v-model="singleShiftForm.userId"
              :items="gtaSelectOptions"
              placeholder="Choose TA..."
              class="w-full"
            />
          </UFormField>
          <BaseFormInput
            v-model="singleShiftForm.date"
            name="shiftDate"
            label="Shift Date"
            type="date"
            required
          />
          <div class="grid grid-cols-2 gap-3">
            <BaseFormInput
              v-model="singleShiftForm.startTime"
              name="startTime"
              label="Start Time (HH:mm)"
              type="time"
              required
            />
            <BaseFormInput
              v-model="singleShiftForm.endTime"
              name="endTime"
              label="End Time (HH:mm)"
              type="time"
              required
            />
          </div>
          <UFormField
            label="Shift Location Override (Optional)"
            help="Leave blank to use the staff member's or course's default location."
          >
            <UInput
              v-model="singleShiftForm.location"
              :placeholder="getStaffDefaultLocation(singleShiftForm.userId) || interviewLocation || 'e.g. McBryde 118 or Zoom link'"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Shift Lead Time Override (Optional)"
            help="Advance notice required (e.g. 2h, 1.5h, 15m, 0). Leave blank to inherit staff/course default."
          >
            <UInput
              v-model="singleShiftForm.leadTime"
              :placeholder="getStaffDefaultLeadTimePlaceholder(singleShiftForm.userId)"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton
            color="neutral"
            variant="outline"
            label="Cancel"
            @click="showAddShiftModal = false"
          />
          <UButton
            color="primary"
            icon="i-lucide-check"
            label="Create Shift"
            :loading="isSavingSingleShift"
            :disabled="!singleShiftForm.userId || !singleShiftForm.date || !singleShiftForm.startTime || !singleShiftForm.endTime"
            @click="handleCreateSingleShift"
          />
        </div>
      </template>
    </UModal>

    <!-- Modal: Edit Single Shift -->
    <UModal v-model:open="showEditShiftModal" title="Edit TA Shift">
      <template #body>
        <div class="space-y-4">
          <UFormField label="TA" required>
            <USelect
              v-model="editShiftForm.userId"
              :items="gtaSelectOptions"
              placeholder="Reassign TA..."
              class="w-full"
            />
          </UFormField>
          <BaseFormInput
            v-model="editShiftForm.date"
            name="editDate"
            label="Shift Date"
            type="date"
            required
          />
          <div class="grid grid-cols-2 gap-3">
            <BaseFormInput
              v-model="editShiftForm.startTime"
              name="editStartTime"
              label="Start Time (HH:mm)"
              type="time"
              required
            />
            <BaseFormInput
              v-model="editShiftForm.endTime"
              name="editEndTime"
              label="End Time (HH:mm)"
              type="time"
              required
            />
          </div>
          <UFormField
            label="Shift Location Override (Optional)"
            help="Leave blank to inherit the staff member's or course's default location."
          >
            <UInput
              v-model="editShiftForm.location"
              :placeholder="getStaffDefaultLocation(editShiftForm.userId) || interviewLocation || 'e.g. McBryde 118 or Zoom link'"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Shift Lead Time Override (Optional)"
            help="Advance notice required (e.g. 2h, 1.5h, 15m, 0). Leave blank to inherit staff/course default."
          >
            <UInput
              v-model="editShiftForm.leadTime"
              :placeholder="getStaffDefaultLeadTimePlaceholder(editShiftForm.userId)"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton
            color="neutral"
            variant="outline"
            label="Cancel"
            @click="showEditShiftModal = false"
          />
          <UButton
            color="primary"
            icon="i-lucide-check"
            label="Save Changes"
            :loading="isUpdatingShift"
            :disabled="!editShiftForm.date || !editShiftForm.startTime || !editShiftForm.endTime"
            @click="handleUpdateShift"
          />
        </div>
      </template>
    </UModal>
    <!-- Modal: Shift Details -->
    <GtaShiftDetailsModal
      v-model:open="showDetailsModal"
      :shift-id="selectedShiftId"
      :course-id="courseId"
      @changed="() => refreshShifts()"
    />

    <!-- Modal: Impact Summary / Pre-Confirmation -->
    <GtaShiftImpactModal
      v-model:open="showImpactModal"
      :impact="impactSummary"
      :action-type="impactActionType"
      :loading="isExecutingConfirmedAction"
      @confirm="handleExecuteConfirmedAction"
    />
  </div>
</template>


<script setup lang="ts">
import { ref, reactive, computed, watch, h, resolveComponent } from 'vue'
import {
  useTeacherGtaShifts,
  type GtaShiftItem
} from '~/composables/features/useTeacherGtaShifts'
import {
  parseProctorShiftString,
  calculateWeeklyShiftHours,
  formatTimeStr12h,
  formatShiftDuration,
  formatShiftDate,
  formatSlotsToShiftString,
  type ParsedShiftSlot
} from '@@/shared/utils/proctor-schedule-parser'
import { extractCalendarDate, getLocalDateString, DEFAULT_TIMEZONE } from '@@/shared/utils/timezone'
import {
  DEFAULT_INTERVIEW_LEAD_TIME_MINUTES,
  formatLeadTimeMinutes
} from '@@/shared/utils/lead-time'
import GtaShiftDetailsModal from '~/components/features/teacher/GtaShiftDetailsModal.vue'
import GtaShiftImpactModal from '~/components/features/teacher/GtaShiftImpactModal.vue'
import type { ShiftImpactSummary } from '@@/shared/schemas/gta-interview.schema'

const props = defineProps<{
  courseId: string
  interviewLocation?: string | null
  interviewLeadTimeMinutes?: number | null
}>()

const emit = defineEmits<{
  (e: 'update:location', loc: string | null): void
  (e: 'update:lead-time', minutes: number | null): void
}>()

const {
  shifts,
  shiftsStatus,
  gtas,
  refreshShifts,
  createShift,
  updateShift,
  deleteShift,
  previewShiftImpact,
  batchGenerateShifts,
  updateInterviewLocation,
  updateStaffInterviewLocation,
  updateCourseInterviewLeadTime,
  updateStaffInterviewLeadTime
} = useTeacherGtaShifts(computed(() => props.courseId))


// --- Location Management ---
const localLocation = ref(props.interviewLocation ?? '')
const isEditingLocation = ref(false)
const isSavingLocation = ref(false)

watch(
  () => props.interviewLocation,
  (loc) => {
    localLocation.value = loc ?? ''
  }
)

const startEditLocation = () => {
  localLocation.value = props.interviewLocation ?? ''
  isEditingLocation.value = true
}

const cancelEditLocation = () => {
  localLocation.value = props.interviewLocation ?? ''
  isEditingLocation.value = false
}

const handleSaveLocation = async () => {
  isSavingLocation.value = true
  try {
    const updated = await updateInterviewLocation(localLocation.value)
    emit('update:location', updated)
    isEditingLocation.value = false
  } finally {
    isSavingLocation.value = false
  }
}

// --- Course Lead Time Management ---
const localLeadTime = ref(formatLeadTimeMinutes(props.interviewLeadTimeMinutes))
const isEditingLeadTime = ref(false)
const isSavingLeadTime = ref(false)

watch(
  () => props.interviewLeadTimeMinutes,
  (val) => {
    localLeadTime.value = formatLeadTimeMinutes(val)
  }
)

const startEditLeadTime = () => {
  localLeadTime.value = formatLeadTimeMinutes(props.interviewLeadTimeMinutes)
  isEditingLeadTime.value = true
}

const cancelEditLeadTime = () => {
  localLeadTime.value = formatLeadTimeMinutes(props.interviewLeadTimeMinutes)
  isEditingLeadTime.value = false
}

const handleSaveLeadTime = async () => {
  isSavingLeadTime.value = true
  try {
    const updated = await updateCourseInterviewLeadTime(localLeadTime.value.trim() || null)
    emit('update:lead-time', updated)
    isEditingLeadTime.value = false
  } finally {
    isSavingLeadTime.value = false
  }
}

// --- GTA Dropdown Options ---
const formatStaffOptionLabel = (g: {
  firstName?: string
  lastName?: string
  email: string
  role?: string
}) => {
  const name = `${g.firstName || ''} ${g.lastName || ''}`.trim()
  const roleTag = g.role === 'TEACHER' || g.role === 'ADMIN' ? ' — Instructor' : ''
  const base = name ? `${name} (${g.email})` : g.email
  return `${base}${roleTag}`
}

const gtaSelectOptions = computed(() => {
  return gtas.value.map((g) => ({
    label: formatStaffOptionLabel(g),
    value: g.id
  }))
})

const gtaFilterOptions = computed(() => {
  const opts = [{ label: 'All Staff', value: 'all' }]
  const map = new Map<string, string>()

  if (gtas.value) {
    for (const g of gtas.value) {
      map.set(g.id, formatStaffOptionLabel(g))
    }
  }

  if (shifts.value) {
    for (const s of shifts.value) {
      if (s.user && s.user.id && !map.has(s.user.id)) {
        const name = `${s.user.firstName || ''} ${s.user.lastName || ''}`.trim()
        map.set(s.user.id, name ? `${name} (${s.user.email})` : s.user.email || s.user.id)
      } else if (s.userId && !map.has(s.userId)) {
        map.set(s.userId, `TA (${s.userId})`)
      }
    }
  }

  for (const [id, label] of map.entries()) {
    opts.push({ label, value: id })
  }
  return opts
})

// --- Shift Filter States ---
const filterGta = ref('all')
const filterStartDate = ref(getLocalDateString(new Date(), DEFAULT_TIMEZONE) || '')
const filterEndDate = ref('')

const selectedGtaId = computed(() => {
  const val = filterGta.value
  if (!val || val === 'all' || val === 'ALL') return 'all'
  if (typeof val === 'object' && val !== null && 'value' in val) {
    return (val as { value: string }).value
  }
  return String(val)
})

const activeFilterCount = computed(() => {
  let count = 0
  if (selectedGtaId.value !== 'all') count++
  if (filterStartDate.value) count++
  if (filterEndDate.value) count++
  return count
})

const resetFilters = () => {
  filterGta.value = 'all'
  filterStartDate.value = ''
  filterEndDate.value = ''
}

const filteredShifts = computed(() => {
  return shifts.value.filter((s) => {
    // 1. GTA Filter
    const targetGta = selectedGtaId.value
    if (targetGta !== 'all') {
      const shiftGtaId = s.userId || s.user?.id
      if (shiftGtaId !== targetGta) return false
    }

    // 2. Date Range: From
    const shiftDateStr = s.date ? extractCalendarDate(s.date) : ''
    if (filterStartDate.value) {
      if (!shiftDateStr || shiftDateStr < filterStartDate.value) return false
    }

    // 3. Date Range: To
    if (filterEndDate.value) {
      if (!shiftDateStr || shiftDateStr > filterEndDate.value) return false
    }

    return true
  })
})

// --- Day of Week Options ---
const dayOfWeekOptions = [
  { label: 'Sunday', value: 0 },
  { label: 'Monday', value: 1 },
  { label: 'Tuesday', value: 2 },
  { label: 'Wednesday', value: 3 },
  { label: 'Thursday', value: 4 },
  { label: 'Friday', value: 5 },
  { label: 'Saturday', value: 6 }
]

// --- Weekly Schedule Builder State ---
const showWeeklyModal = ref(false)
const weeklyGtaId = ref('')
const weeklyRawText = ref('')
const weeklySlots = ref<ParsedShiftSlot[]>([])
const weeklyStartDate = ref('')
const weeklyEndDate = ref('')
const isGeneratingShifts = ref(false)

const getGtaStoredShiftDefinition = (gtaId: string): string => {
  if (!gtaId) return ''
  const gta = gtas.value.find((g) => g.id === gtaId)
  if (gta?.shiftDefinition?.trim()) {
    return gta.shiftDefinition.trim()
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const cached = window.localStorage.getItem(`gta-shift-def:${props.courseId}:${gtaId}`)
      if (cached?.trim()) return cached.trim()
    } catch {
      // ignore
    }
  }
  return ''
}

const saveGtaStoredShiftDefinition = (gtaId: string, definition: string) => {
  if (!gtaId) return
  const gta = gtas.value.find((g) => g.id === gtaId)
  if (gta) {
    gta.shiftDefinition = definition
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (definition) {
        window.localStorage.setItem(`gta-shift-def:${props.courseId}:${gtaId}`, definition)
      }
    } catch {
      // ignore
    }
  }
}

const populateShiftListForGta = (gtaId: string) => {
  const storedDef = getGtaStoredShiftDefinition(gtaId)
  if (storedDef) {
    weeklyRawText.value = storedDef
    const parsed = parseProctorShiftString(storedDef)
    weeklySlots.value = parsed
  } else {
    weeklyRawText.value = ''
    weeklySlots.value = []
  }
}

watch(weeklyGtaId, (newId) => {
  if (showWeeklyModal.value) {
    populateShiftListForGta(newId)
  }
})

const weeklyStaffLocation = ref('')
const isSavingStaffLocation = ref(false)
const weeklyStaffLeadTime = ref('')
const isSavingStaffLeadTime = ref(false)

const getStaffDefaultLocation = (userId?: string) => {
  if (!userId) return ''
  return gtas.value.find((g) => g.id === userId)?.interviewLocation || ''
}

const getStaffDefaultLeadTimeMinutes = (userId?: string): number | null => {
  if (!userId) return null
  const val = gtas.value.find((g) => g.id === userId)?.interviewLeadTimeMinutes
  return val !== undefined ? val : null
}

const courseLeadTimeDisplayPlaceholder = computed(() => {
  const mins =
    props.interviewLeadTimeMinutes !== null && props.interviewLeadTimeMinutes !== undefined
      ? props.interviewLeadTimeMinutes
      : DEFAULT_INTERVIEW_LEAD_TIME_MINUTES
  return `Default: ${formatLeadTimeMinutes(mins)}`
})

const getStaffDefaultLeadTimePlaceholder = (userId?: string) => {
  const staffMins = getStaffDefaultLeadTimeMinutes(userId)
  if (staffMins !== null) {
    return `Staff default: ${formatLeadTimeMinutes(staffMins)}`
  }
  return courseLeadTimeDisplayPlaceholder.value
}

const handleSaveWeeklyStaffLocation = async () => {
  if (!weeklyGtaId.value) return
  isSavingStaffLocation.value = true
  try {
    await updateStaffInterviewLocation(weeklyGtaId.value, weeklyStaffLocation.value || null)
  } finally {
    isSavingStaffLocation.value = false
  }
}

const handleSaveWeeklyStaffLeadTime = async () => {
  if (!weeklyGtaId.value) return
  isSavingStaffLeadTime.value = true
  try {
    await updateStaffInterviewLeadTime(weeklyGtaId.value, weeklyStaffLeadTime.value.trim() || null)
  } finally {
    isSavingStaffLeadTime.value = false
  }
}

const openWeeklyModal = () => {
  weeklyGtaId.value = gtas.value[0]?.id || ''
  weeklyStaffLocation.value = getStaffDefaultLocation(weeklyGtaId.value)
  weeklyStaffLeadTime.value = formatLeadTimeMinutes(getStaffDefaultLeadTimeMinutes(weeklyGtaId.value))
  populateShiftListForGta(weeklyGtaId.value)
  setPresetWeeks(4)
  showWeeklyModal.value = true
}

watch(weeklyGtaId, (newId) => {
  weeklyStaffLocation.value = getStaffDefaultLocation(newId)
  weeklyStaffLeadTime.value = formatLeadTimeMinutes(getStaffDefaultLeadTimeMinutes(newId))
})

const handleWeeklyTextChange = () => {
  if (!weeklyRawText.value.trim()) {
    weeklySlots.value = []
    return
  }
  const parsed = parseProctorShiftString(weeklyRawText.value)
  if (parsed.length > 0) {
    weeklySlots.value = parsed
    saveGtaStoredShiftDefinition(weeklyGtaId.value, weeklyRawText.value)
  }
}

const syncWeeklyRawTextFromSlots = () => {
  if (weeklySlots.value.length > 0) {
    const formatted = formatSlotsToShiftString(weeklySlots.value)
    weeklyRawText.value = formatted
    saveGtaStoredShiftDefinition(weeklyGtaId.value, formatted)
  } else {
    weeklyRawText.value = ''
  }
}

const weeklyTotalHours = computed(() => {
  return calculateWeeklyShiftHours(weeklySlots.value)
})

const addWeeklySlot = () => {
  weeklySlots.value.push({
    dayOfWeek: 1,
    dayName: 'Monday',
    startTime: '10:00',
    endTime: '12:00',
    durationHours: 2.0
  })
  syncWeeklyRawTextFromSlots()
}

const removeWeeklySlot = (idx: number) => {
  weeklySlots.value.splice(idx, 1)
  syncWeeklyRawTextFromSlots()
}

const calculateSlotDuration = (start: string, end: string) => {
  if (!start || !end) return 0
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const dur = (eh * 60 + em - (sh * 60 + sm)) / 60
  return Math.round((dur > 0 ? dur : 0) * 10) / 10
}

const setPresetWeeks = (weeks: number) => {
  const today = new Date()
  const day = today.getDay()
  const diffToMon = day === 1 ? 0 : (8 - day) % 7
  const start = new Date(today)
  start.setDate(today.getDate() + diffToMon)

  const end = new Date(start)
  end.setDate(start.getDate() + weeks * 7 - 3) // Friday of that week

  const pad = (n: number) => String(n).padStart(2, '0')
  weeklyStartDate.value = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
  weeklyEndDate.value = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`
}

const handleBatchGenerate = async () => {
  if (!weeklyGtaId.value || !weeklyStartDate.value || !weeklyEndDate.value || weeklySlots.value.length === 0)
    return
  isGeneratingShifts.value = true
  const shiftDefinition = weeklyRawText.value.trim() || formatSlotsToShiftString(weeklySlots.value)
  try {
    await batchGenerateShifts({
      userId: weeklyGtaId.value,
      startDate: weeklyStartDate.value,
      endDate: weeklyEndDate.value,
      shiftDefinition,
      shifts: weeklySlots.value.map((s) => ({
        dayOfWeek: Number(s.dayOfWeek),
        startTime: s.startTime,
        endTime: s.endTime
      }))
    })
    saveGtaStoredShiftDefinition(weeklyGtaId.value, shiftDefinition)
    showWeeklyModal.value = false
  } finally {
    isGeneratingShifts.value = false
  }
}

// --- Single Shift Add State ---
const showAddShiftModal = ref(false)
const isSavingSingleShift = ref(false)
const singleShiftForm = reactive({
  userId: '',
  date: '',
  startTime: '10:00',
  endTime: '12:00',
  location: '',
  leadTime: ''
})

const openAddShiftModal = () => {
  singleShiftForm.userId = gtas.value[0]?.id || ''
  singleShiftForm.date = getLocalDateString(new Date(), DEFAULT_TIMEZONE) || ''
  singleShiftForm.startTime = '10:00'
  singleShiftForm.endTime = '12:00'
  singleShiftForm.location = ''
  singleShiftForm.leadTime = ''
  showAddShiftModal.value = true
}

const handleCreateSingleShift = async () => {
  if (!singleShiftForm.userId || !singleShiftForm.date || !singleShiftForm.startTime || !singleShiftForm.endTime)
    return
  isSavingSingleShift.value = true
  try {
    await createShift({
      userId: singleShiftForm.userId,
      date: singleShiftForm.date,
      startTime: singleShiftForm.startTime,
      endTime: singleShiftForm.endTime,
      location: singleShiftForm.location.trim() || null,
      interviewLeadTimeMinutes: singleShiftForm.leadTime.trim() || null
    })
    showAddShiftModal.value = false
  } finally {
    isSavingSingleShift.value = false
  }
}

// --- Edit Single Shift State ---
const showEditShiftModal = ref(false)
const editingShiftId = ref('')
const isUpdatingShift = ref(false)
const editShiftForm = reactive({
  userId: '',
  date: '',
  startTime: '',
  endTime: '',
  location: '',
  leadTime: ''
})

// --- Details & Impact Modal State ---
const showDetailsModal = ref(false)
const selectedShiftId = ref<string | null>(null)

const showImpactModal = ref(false)
const impactSummary = ref<ShiftImpactSummary | null>(null)
const impactActionType = ref<'edit' | 'delete'>('edit')
const isExecutingConfirmedAction = ref(false)
const pendingDeleteShiftId = ref('')

const openDetailsModal = (shift: GtaShiftItem) => {
  selectedShiftId.value = shift.id
  showDetailsModal.value = true
}

const openEditShiftModal = (shift: GtaShiftItem) => {
  editingShiftId.value = shift.id
  editShiftForm.userId = shift.userId || shift.user?.id || ''
  const dateStr = typeof shift.date === 'string' ? shift.date.split('T')[0] : ''
  editShiftForm.date = dateStr || ''
  editShiftForm.startTime = shift.startTime
  editShiftForm.endTime = shift.endTime
  editShiftForm.location = shift.location || ''
  editShiftForm.leadTime = formatLeadTimeMinutes(shift.interviewLeadTimeMinutes)
  showEditShiftModal.value = true
}

const handleUpdateShift = async () => {
  if (!editingShiftId.value || !editShiftForm.date || !editShiftForm.startTime || !editShiftForm.endTime)
    return
  isUpdatingShift.value = true
  try {
    const preview = await previewShiftImpact(editingShiftId.value, {
      userId: editShiftForm.userId || undefined,
      date: editShiftForm.date,
      startTime: editShiftForm.startTime,
      endTime: editShiftForm.endTime
    })

    if (preview && (preview.rescheduled?.length > 0 || preview.cancelled?.length > 0)) {
      impactSummary.value = preview
      impactActionType.value = 'edit'
      showEditShiftModal.value = false
      showImpactModal.value = true
    } else {
      await updateShift(editingShiftId.value, {
        userId: editShiftForm.userId || undefined,
        date: editShiftForm.date,
        startTime: editShiftForm.startTime,
        endTime: editShiftForm.endTime,
        location: editShiftForm.location.trim() || null,
        interviewLeadTimeMinutes: editShiftForm.leadTime.trim() || null
      })
      showEditShiftModal.value = false
      editingShiftId.value = ''
    }
  } finally {
    isUpdatingShift.value = false
  }
}

const startDeleteShift = async (shiftId: string) => {
  pendingDeleteShiftId.value = shiftId
  try {
    const preview = await previewShiftImpact(shiftId, { isDelete: true })
    impactSummary.value = preview
  } catch {
    impactSummary.value = { rescheduled: [], cancelled: [] }
  }
  impactActionType.value = 'delete'
  showImpactModal.value = true
}

const handleExecuteConfirmedAction = async () => {
  isExecutingConfirmedAction.value = true
  try {
    if (impactActionType.value === 'edit') {
      if (editingShiftId.value) {
        await updateShift(editingShiftId.value, {
          userId: editShiftForm.userId || undefined,
          date: editShiftForm.date,
          startTime: editShiftForm.startTime,
          endTime: editShiftForm.endTime,
          location: editShiftForm.location.trim() || null,
          interviewLeadTimeMinutes: editShiftForm.leadTime.trim() || null
        })
        editingShiftId.value = ''
      }
    } else if (impactActionType.value === 'delete') {
      if (pendingDeleteShiftId.value) {
        await deleteShift(pendingDeleteShiftId.value)
        pendingDeleteShiftId.value = ''
      }
    }
    showImpactModal.value = false
  } finally {
    isExecutingConfirmedAction.value = false
  }
}


const isShiftFull = (shift: GtaShiftItem): boolean => {
  const total = shift.totalSlots ?? 0
  const booked = shift.bookedSlots ?? 0
  return total > 0 && booked >= total
}

const shiftRowClass = (row: { original: GtaShiftItem }): string => {
  if (isShiftFull(row.original)) {
    return 'bg-red-50/70 dark:bg-red-950/30 border-l-4 border-l-red-500 dark:border-l-red-400'
  }
  return ''
}

// --- Shift Columns ---
const shiftColumns = [
  {
    accessorKey: 'user',
    header: 'TA',
    cell: ({ row }: { row: { original: GtaShiftItem } }) => {
      const user = row.original.user
      const name = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Unknown TA'
      return h('div', { class: 'flex items-center gap-3' }, [
        h(
          'div',
          {
            class:
              'w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-950 flex items-center justify-center text-primary-700 dark:text-primary-300 font-bold text-xs'
          },
          user?.firstName?.[0] || 'T'
        ),
        h('div', { class: 'min-w-0' }, [
          h('p', { class: 'text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate' }, name),
          h('p', { class: 'text-xs text-neutral-500 truncate' }, user?.email || '')
        ])
      ])
    }
  },
  {
    accessorKey: 'date',
    header: 'Date',
    cell: ({ row }: { row: { original: GtaShiftItem } }) => formatShiftDate(row.original.date)
  },
  {
    accessorKey: 'hours',
    header: 'Shift Hours',
    cell: ({ row }: { row: { original: GtaShiftItem } }) => {
      const dur = formatShiftDuration(row.original.startTime, row.original.endTime)
      return `${formatTimeStr12h(row.original.startTime)} – ${formatTimeStr12h(row.original.endTime)}${dur ? ` (${dur})` : ''}`
    }
  },
  {
    accessorKey: 'location',
    header: 'Location',
    cell: ({ row }: { row: { original: GtaShiftItem } }) => {
      const shiftLoc = row.original.location
      const staffLoc = getStaffDefaultLocation(row.original.userId)
      const effective = shiftLoc || staffLoc || props.interviewLocation
      if (!effective) return h('span', { class: 'text-xs text-neutral-400 italic' }, 'Default')
      return h('div', { class: 'flex items-center gap-1.5 text-xs' }, [
        h('span', { class: shiftLoc || staffLoc ? 'font-medium text-neutral-900 dark:text-neutral-100' : 'text-neutral-500' }, effective),
        shiftLoc
          ? h('span', { class: 'text-[10px] px-1.5 py-0.5 rounded bg-primary-50 dark:bg-primary-950 text-primary-600 dark:text-primary-400' }, 'Shift')
          : staffLoc
            ? h('span', { class: 'text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400' }, 'Staff')
            : null
      ])
    }
  },
  {
    accessorKey: 'appointments',
    header: 'Appointments',
    cell: ({ row }: { row: { original: GtaShiftItem } }) => {
      const total = row.original.totalSlots
      const booked = row.original.bookedSlots ?? 0
      if (total === undefined) {
        return h('span', { class: 'text-xs text-neutral-400' }, '—')
      }
      const full = total > 0 && booked >= total
      return h(
        'span',
        {
          class: full
            ? 'text-xs font-semibold text-red-600 dark:text-red-400'
            : 'text-xs font-medium text-neutral-900 dark:text-neutral-100'
        },
        `${booked}/${total}`
      )
    }
  },
  {
    id: 'actions',
    header: 'Actions',
    cell: ({ row }: { row: { original: GtaShiftItem } }) =>
      h('div', { class: 'flex items-center gap-1' }, [
        h(resolveComponent('UButton'), {
          color: 'neutral',
          variant: 'ghost',
          size: 'sm',
          icon: 'i-lucide-info',
          title: 'Shift Details & Slots',
          onClick: () => openDetailsModal(row.original)
        }),
        h(resolveComponent('UButton'), {
          color: 'neutral',
          variant: 'ghost',
          size: 'sm',
          icon: 'i-lucide-pencil',
          title: 'Edit Shift',
          onClick: () => openEditShiftModal(row.original)
        }),
        h(resolveComponent('UButton'), {
          color: 'error',
          variant: 'ghost',
          size: 'sm',
          icon: 'i-lucide-trash-2',
          title: 'Delete Shift',
          onClick: () => startDeleteShift(row.original.id)
        })
      ])
  }
]

</script>
