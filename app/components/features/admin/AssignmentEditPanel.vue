<template>
  <USlideover
    v-model:open="open"
    :title="isEdit ? 'Edit Assignment' : 'Add Assignment'"
    :description="panelDescription"
  >
    <template #body>
      <UForm ref="formRef" :state="state" @submit="handleSubmit">
        <div class="space-y-6">
          <BaseFormInput
            v-model="state.title"
            name="title"
            label="Title"
            placeholder="e.g. Homework 1"
          />
          <BaseFormInput
            v-model="state.canvasAssignmentId"
            name="canvasAssignmentId"
            label="Canvas Assignment ID"
            placeholder="Optional"
          />
          <BaseFormInput
            v-model="state.dueDate"
            name="dueDate"
            label="Due Date"
            type="datetime-local"
          />
          <BaseFormInput
            v-model="state.availableFrom"
            name="availableFrom"
            label="Available From"
            type="datetime-local"
          />
          <BaseFormInput
            v-model="state.acceptUntil"
            name="acceptUntil"
            label="Accept Until"
            type="datetime-local"
          />

          <!-- CBTF Scheduling Options -->
          <div class="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  Require CBTF Testing Center Reservation
                </p>
                <p class="text-xs text-neutral-500">
                  Students must reserve a workstation slot at the testing facility to take this
                  exam.
                </p>
              </div>
              <USwitch v-model="state.isSchedulable" />
            </div>

            <div
              v-if="state.isSchedulable"
              class="space-y-4 pl-4 border-l-2 border-primary-500/50"
            >
              <div>
                <label class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Reservation Block Duration
                </label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    class="p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between"
                    :class="[
                      state.cbtfDurationMinutes === 60
                        ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-medium ring-1 ring-primary-500'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    ]"
                    @click="state.cbtfDurationMinutes = 60"
                  >
                    <div>
                      <div class="text-xs font-semibold">60 Minutes</div>
                      <div class="text-[11px] text-neutral-500">Standard Exam (≤ 50 min)</div>
                    </div>
                    <UIcon
                      v-if="state.cbtfDurationMinutes === 60"
                      name="i-lucide-check-circle-2"
                      class="w-4 h-4 text-primary-500 shrink-0"
                    />
                  </button>

                  <button
                    type="button"
                    class="p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between"
                    :class="[
                      state.cbtfDurationMinutes === 30
                        ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-medium ring-1 ring-primary-500'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    ]"
                    @click="state.cbtfDurationMinutes = 30"
                  >
                    <div>
                      <div class="text-xs font-semibold">30 Minutes</div>
                      <div class="text-[11px] text-neutral-500">Quiz / Short Test (≤ 25 min)</div>
                    </div>
                    <UIcon
                      v-if="state.cbtfDurationMinutes === 30"
                      name="i-lucide-check-circle-2"
                      class="w-4 h-4 text-primary-500 shrink-0"
                    />
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <BaseFormInput
                  v-model="state.scheduleWindowStart"
                  name="scheduleWindowStart"
                  label="Reservation Window Start"
                  type="datetime-local"
                />
                <BaseFormInput
                  v-model="state.scheduleWindowEnd"
                  name="scheduleWindowEnd"
                  label="Reservation Window End"
                  type="datetime-local"
                />
              </div>
            </div>
          </div>

          <!-- TA Grading Interview Options -->
          <div class="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  Require TA Grading Interview
                </p>
                <p class="text-xs text-neutral-500">
                  Students must schedule and complete a 1-on-1 interview with a TA before redeeming resubmission passes.
                </p>
              </div>
              <USwitch v-model="state.hasInterviews" />
            </div>

            <div
              v-if="state.hasInterviews"
              class="space-y-4 pl-4 border-l-2 border-primary-500/50"
            >
              <div class="flex items-center justify-between gap-4">
                <div class="space-y-0.5">
                  <p class="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                    Require Interview Before Pass Redemption
                  </p>
                  <p class="text-xs text-neutral-500">
                    When enabled, students must complete a TA interview before redeeming a mastery or resubmission pass.
                  </p>
                </div>
                <USwitch v-model="state.requireInterviewForPass" />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <BaseFormInput
                  v-model="state.interviewWindowStart"
                  name="interviewWindowStart"
                  label="Interview Window Start"
                  type="datetime-local"
                />
                <BaseFormInput
                  v-model="state.interviewWindowEnd"
                  name="interviewWindowEnd"
                  label="Interview Window End"
                  type="datetime-local"
                />
              </div>
            </div>
          </div>

          <!-- Pass Type Eligibility Multi-Select (edit mode only) -->
          <UFormField v-if="isEdit" label="Eligible Pass Types" name="passTypes">
            <USelectMenu
              v-model="selectedPassTypeIds"
              :items="passTypeMenuItems"
              multiple
              value-key="id"
              placeholder="Select pass types…"
              class="w-full"
              :search-input="false"
            >
              <template #item-label="{ item }">
                <div class="flex items-center gap-2">
                  <span>{{ item.label }}</span>
                  <UBadge
                    v-if="autoPassTypeIds.has(item.id)"
                    label="pattern match"
                    size="sm"
                    color="neutral"
                    variant="subtle"
                  />
                </div>
              </template>
            </USelectMenu>
            <p class="text-xs text-neutral-500 mt-1">
              Select or deselect pass types eligible for this assignment.
            </p>
          </UFormField>
        </div>
      </UForm>
    </template>

    <template #footer>
      <div class="flex gap-3 justify-end w-full">
        <UButton
          color="neutral"
          variant="outline"
          label="Cancel"
          icon="i-lucide-x"
          :disabled="saving"
          @click="open = false"
        />
        <UButton
          color="primary"
          :label="isEdit ? 'Save' : 'Create'"
          :icon="isEdit ? 'i-lucide-save' : 'i-lucide-plus'"
          :loading="saving"
          :disabled="saving"
          @click="formRef?.submit()"
        />
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onUnmounted, useTemplateRef } from 'vue'
import { formatDateTimeInput, parseDateTimeInput } from '@@/shared/utils/timezone'
import { useAdminAssignments } from '~/composables/features/admin/useAdminAssignments'
const { success, error: showError } = useNotifications()

interface AssignmentData {
  id: string
  title: string | null
  canvasAssignmentId: string | null
  dueDate: string | null
  availableFrom: string | null
  acceptUntil: string | null
  isSchedulable?: boolean | null
  scheduleWindowStart?: string | null
  scheduleWindowEnd?: string | null
  hasInterviews?: boolean | null
  requireInterviewForPass?: boolean | null
  interviewWindowStart?: string | null
  interviewWindowEnd?: string | null
  eligibilities?: {
    passTypeId: string
    passTypeName: string
    isAutomatic: boolean
  }[]
}

interface PassTypeOption {
  id: string
  name: string
}

const props = defineProps<{
  assignment: AssignmentData | null
  courseId?: string | null
  passTypes?: PassTypeOption[] | null
}>()

const emit = defineEmits<{
  saved: [
    id: string,
    updates: {
      title: string | null
      canvasAssignmentId: string | null
      dueDate: string | null
      availableFrom: string | null
      acceptUntil: string | null
      isSchedulable?: boolean | null
      cbtfDurationMinutes?: number | null
      scheduleWindowStart?: string | null
      scheduleWindowEnd?: string | null
      hasInterviews?: boolean | null
      requireInterviewForPass?: boolean | null
      interviewWindowStart?: string | null
      interviewWindowEnd?: string | null
    }
  ]
  created: []
}>()

const open = defineModel<boolean>('open', { required: true })

const formRef = useTemplateRef('formRef')
const saving = ref(false)
const { createAssignment, updateAssignment } = useAdminAssignments()

const isEdit = computed(() => !!props.assignment)
const panelDescription = computed(() => {
  if (isEdit.value) return props.assignment?.title || 'Assignment'
  return 'Create a new assignment'
})

const state = reactive({
  title: '',
  canvasAssignmentId: '',
  dueDate: '',
  availableFrom: '',
  acceptUntil: '',
  isSchedulable: false,
  cbtfDurationMinutes: 60,
  scheduleWindowStart: '',
  scheduleWindowEnd: '',
  hasInterviews: false,
  requireInterviewForPass: true,
  interviewWindowStart: '',
  interviewWindowEnd: ''
})

// --- Pass type eligibility state ---
const selectedPassTypeIds = ref<string[]>([])

/** IDs of pass types that are auto-matched (read-only, cannot be deselected) */
const autoPassTypeIds = computed(() => {
  const set = new Set<string>()
  if (props.assignment?.eligibilities) {
    for (const e of props.assignment.eligibilities) {
      if (e.isAutomatic) set.add(e.passTypeId)
    }
  }
  return set
})

/** Build menu items for USelectMenu. */
const passTypeMenuItems = computed(() => {
  if (!props.passTypes) return []
  return props.passTypes.map((pt) => ({
    id: pt.id,
    label: pt.name
  }))
})

function toLocalDatetime(iso: string | null): string {
  return formatDateTimeInput(iso)
}

function syncFormFromProps() {
  const assignment = props.assignment
  if (assignment) {
    state.title = assignment.title ?? ''
    state.canvasAssignmentId = assignment.canvasAssignmentId ?? ''
    state.dueDate = toLocalDatetime(assignment.dueDate)
    state.availableFrom = toLocalDatetime(assignment.availableFrom)
    state.acceptUntil = toLocalDatetime(assignment.acceptUntil)
    state.isSchedulable = !!assignment.isSchedulable
    state.cbtfDurationMinutes = assignment.cbtfDurationMinutes ?? 60
    state.scheduleWindowStart = toLocalDatetime(assignment.scheduleWindowStart ?? null)
    state.scheduleWindowEnd = toLocalDatetime(assignment.scheduleWindowEnd ?? null)
    state.hasInterviews = !!assignment.hasInterviews
    state.requireInterviewForPass = assignment.requireInterviewForPass ?? true
    state.interviewWindowStart = toLocalDatetime(assignment.interviewWindowStart ?? null)
    state.interviewWindowEnd = toLocalDatetime(assignment.interviewWindowEnd ?? null)

    // Pre-select all currently eligible pass types (auto + manual)
    if (assignment.eligibilities) {
      selectedPassTypeIds.value = assignment.eligibilities.map((e) => e.passTypeId)
    } else {
      selectedPassTypeIds.value = []
    }
  } else {
    state.title = ''
    state.canvasAssignmentId = ''
    state.dueDate = ''
    state.availableFrom = ''
    state.acceptUntil = ''
    state.isSchedulable = false
    state.cbtfDurationMinutes = 60
    state.scheduleWindowStart = ''
    state.scheduleWindowEnd = ''
    state.hasInterviews = false
    state.requireInterviewForPass = true
    state.interviewWindowStart = ''
    state.interviewWindowEnd = ''
    selectedPassTypeIds.value = []
  }
}

const stopSyncWatch = watch(
  [() => props.assignment, open],
  () => {
    if (open.value) {
      syncFormFromProps()
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  stopSyncWatch()
})

const handleSubmit = async () => {
  saving.value = true
  try {
    const body: Record<string, any> = {
      title: state.title || null,
      canvasAssignmentId: state.canvasAssignmentId || null,
      dueDate: parseDateTimeInput(state.dueDate),
      availableFrom: parseDateTimeInput(state.availableFrom),
      acceptUntil: parseDateTimeInput(state.acceptUntil),
      isSchedulable: state.isSchedulable,
      cbtfDurationMinutes: state.isSchedulable ? (state.cbtfDurationMinutes || 60) : 60,
      scheduleWindowStart:
        state.isSchedulable ? parseDateTimeInput(state.scheduleWindowStart) : null,
      scheduleWindowEnd:
        state.isSchedulable ? parseDateTimeInput(state.scheduleWindowEnd) : null,
      hasInterviews: state.hasInterviews,
      requireInterviewForPass: state.hasInterviews ? state.requireInterviewForPass : true,
      interviewWindowStart:
        state.hasInterviews ? parseDateTimeInput(state.interviewWindowStart) : null,
      interviewWindowEnd:
        state.hasInterviews ? parseDateTimeInput(state.interviewWindowEnd) : null
    }

    if (isEdit.value) {
      // Include all selected pass type IDs in edit mode
      body.manualPassTypeIds = selectedPassTypeIds.value

      await updateAssignment(props.assignment!.id, body)
      success({
        title: 'Assignment updated',
        message: 'The assignment has been saved successfully.'
      })
      emit('saved', props.assignment!.id, body as any)
    } else {
      if (!props.courseId) {
        showError({
          title: 'Validation error',
          message: 'No course selected for this assignment.'
        })
        return
      }
      await createAssignment({ ...body, courseId: props.courseId })
      success({
        title: 'Assignment created',
        message: 'The new assignment has been created successfully.'
      })
      emit('created')
    }
    open.value = false
  } catch (err: any) {
    showError({
      title: isEdit.value ? 'Update failed' : 'Create failed',
      message: err?.data?.message || 'An unexpected error occurred.'
    })
  } finally {
    saving.value = false
  }
}
</script>
