<template>
  <UPageHeader
    :title="courseCode ? `${courseCode}: ${courseTitle || ''}` : courseTitle || ''"
    :description="t('pages.dashboard.teacher.subtitle')"
    class="border-b-0 mb-4"
  >
    <template #links>
      <BaseButton
        v-if="courseId"
        icon="i-lucide-user-check"
        color="neutral"
        variant="outline"
        size="md"
        class="cursor-pointer font-medium"
        to="/interviews"
      >
        Interview Console
      </BaseButton>
      <BaseButton
        v-if="courseId"
        icon="i-lucide-settings"
        color="neutral"
        variant="outline"
        size="md"
        class="cursor-pointer font-medium"
        @click="courseSettingsOpen = true"
      >
        Course Settings
      </BaseButton>
      <BaseButton
        icon="i-lucide-eye"
        color="neutral"
        variant="outline"
        size="md"
        class="cursor-pointer font-medium"
        @click="enterStudentView"
      >
        Student View
      </BaseButton>
    </template>
  </UPageHeader>

  <!-- TA Interview Location Banner -->
  <div
    v-if="currentInterviewLocation"
    class="mb-6 px-4 py-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400"
  >
    <div class="flex items-center gap-2">
      <UIcon name="i-lucide-map-pin" class="w-4 h-4 text-primary-500 shrink-0" />
      <span>TA Interview Location: <strong class="text-neutral-800 dark:text-neutral-200">{{ currentInterviewLocation }}</strong></span>
    </div>
    <UButton
      size="sm"
      variant="ghost"
      color="neutral"
      label="Change"
      @click="courseSettingsOpen = true"
    />
  </div>

  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    <!-- Quick Stats -->
    <BaseCard>
      <div class="text-center">
        <p class="text-sm text-neutral-500 dark:text-neutral-400 font-medium lowercase">
          {{ t('pages.dashboard.teacher.stats.activeAssignments') }}
        </p>
        <p class="text-4xl font-bold text-primary-600 dark:text-primary-400 mt-1">0</p>
      </div>
    </BaseCard>

    <BaseCard>
      <div class="text-center">
        <p class="text-sm text-neutral-500 dark:text-neutral-400 font-medium lowercase">
          {{ t('pages.dashboard.teacher.stats.pendingRequests') }}
        </p>
        <p class="text-4xl font-bold text-secondary-600 dark:text-secondary-400 mt-1">0</p>
      </div>
    </BaseCard>

    <BaseCard>
      <div class="text-center">
        <p class="text-sm text-neutral-500 dark:text-neutral-400 font-medium lowercase">
          {{ t('pages.dashboard.teacher.stats.enrolledStudents') }}
        </p>
        <p class="text-4xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">0</p>
      </div>
    </BaseCard>
  </div>

  <!-- Pass Types Management -->
  <div class="space-y-4 pt-8">
    <h3 class="text-lg font-semibold text-neutral-900 dark:text-neutral-100 px-1">Pass Types</h3>
    <BaseDataTable
      :key="passTypesTableKey"
      :data="passTypesData?.data"
      :columns="passTypeColumns"
      :loading="passTypesStatus === 'pending'"
      searchable
      search-placeholder="Search pass types…"
      empty-icon="i-lucide-coins"
      empty-text="No pass types configured yet."
    >
      <template #toolbar>
        <UButton icon="i-lucide-plus" label="Add Pass Type" @click="openPassTypeCreate" />
      </template>
    </BaseDataTable>
  </div>

  <!-- Assignments Management -->
  <div class="space-y-4 pt-8">
    <h3 class="text-lg font-semibold text-neutral-900 dark:text-neutral-100 px-1">Assignments</h3>
    <BaseDataTable
      :key="assignmentsTableKey"
      :data="sortedAssignments"
      :columns="assignmentColumns"
      :row-class="assignmentRowClass"
      :loading="assignmentsStatus === 'pending'"
      searchable
      search-placeholder="Search assignments…"
      empty-icon="i-lucide-clipboard-list"
      empty-text="No assignments found."
    >
      <template #filters>
        <UDropdownMenu :items="assignmentFilterMenuItems" :content="{ align: 'start' }">
          <UButton
            icon="i-lucide-filter"
            :label="isDefaultFilters ? 'Filter' : 'Filter (custom)'"
            :color="isDefaultFilters ? 'neutral' : 'primary'"
            variant="outline"
            size="sm"
          >
            <template v-if="!isDefaultFilters" #trailing>
              <span class="w-1.5 h-1.5 rounded-full bg-primary-500" />
            </template>
          </UButton>
        </UDropdownMenu>
      </template>

      <template #toolbar>
        <template v-if="canSync">
          <UButton
            :loading="syncing"
            icon="i-lucide-refresh-cw"
            label="Sync assignments"
            variant="ghost"
            color="neutral"
            class="mr-2"
            @click="syncAssignments"
          />
          <UButton
            icon="i-lucide-key-round"
            label="Canvas Token"
            variant="soft"
            color="success"
            class="mr-2"
            @click="openApiKeyModal"
          />
        </template>
        <UButton
          v-else-if="isTokenExpired"
          icon="i-lucide-alert-triangle"
          label="Token Expired — Update"
          variant="soft"
          color="error"
          class="mr-2"
          @click="openApiKeyModal"
        />
        <UButton
          v-else
          icon="i-lucide-key"
          label="Enable Assignment Sync"
          variant="outline"
          color="primary"
          class="mr-2"
          @click="openApiKeyModal"
        />
        <UButton icon="i-lucide-plus" label="Add Assignment" @click="openAssignmentCreate" />
      </template>
    </BaseDataTable>
  </div>

  <!-- Course Sections -->
  <div class="space-y-4 pt-8">
    <div class="flex items-center justify-between px-1">
      <div class="flex items-center gap-3">
        <h3 class="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Course Sections
        </h3>
        <UBadge
          :label="`${sectionsData?.data?.length ?? 0} section${(sectionsData?.data?.length ?? 0) === 1 ? '' : 's'}`"
          color="neutral"
          variant="subtle"
          size="sm"
        />
      </div>
      <UButton
        icon="i-lucide-refresh-cw"
        variant="ghost"
        color="neutral"
        size="sm"
        :loading="sectionsStatus === 'pending'"
        @click="() => refreshSections()"
      />
    </div>
    <BaseDataTable
      :data="sectionsData?.data"
      :columns="sectionColumns"
      :loading="sectionsStatus === 'pending'"
      searchable
      search-placeholder="Search course sections…"
      empty-icon="i-lucide-layers"
      empty-text="No course sections found. Sync with Canvas to import sections."
    />
    <div
      v-if="sectionsData?.data && sectionsData.data.length === 0 && lastRosterSyncAt"
      class="p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5"
    >
      <UIcon
        name="i-lucide-info"
        class="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
      />
      <div>
        <p class="font-medium">No sections detected in Canvas roster sync.</p>
        <p class="text-amber-700 dark:text-amber-400 mt-0.5">
          If your course uses multiple sections, ensure your Canvas LTI Developer Key includes
          <code class="bg-amber-100 dark:bg-amber-900/50 px-1 py-0.5 rounded font-mono"
            >canvas_section_ids: $Canvas.course.sectionIds</code
          >
          under Custom Fields.
        </p>
      </div>
    </div>
  </div>

  <!-- Student Roster & Pass Balances -->
  <div class="space-y-4 pt-8">
    <div class="flex flex-wrap items-center justify-between gap-2 px-1">
      <div>
        <h3 class="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Students & Pass Balances
        </h3>
        <p
          v-if="lastRosterSyncAt"
          class="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 flex flex-wrap items-center gap-x-2"
        >
          <span>{{
            t('dashboard.rosterSync.lastSynced', { date: formatDate(lastRosterSyncAt) })
          }}</span>
          <span v-if="rosterSyncDetails" class="text-neutral-400 dark:text-neutral-500">•</span>
          <span v-if="rosterSyncDetails" class="font-medium text-neutral-600 dark:text-neutral-300">
            {{ rosterSyncDetails.studentsWithSection }} of {{ rosterSyncDetails.totalStudents }} in
            sections
          </span>
        </p>
      </div>
      <div class="flex items-center gap-2">
        <UButton
          icon="i-lucide-users"
          :label="t('dashboard.rosterSync.syncRosterButton')"
          variant="outline"
          color="primary"
          size="sm"
          :loading="isRosterSyncing"
          @click="triggerManualRosterSync"
        />
        <UButton
          icon="i-lucide-refresh-cw"
          variant="ghost"
          color="neutral"
          size="sm"
          :loading="studentsStatus === 'pending'"
          @click="() => refreshStudents()"
        />
      </div>
    </div>
    <BaseDataTable
      :data="studentsData?.data"
      :columns="studentColumns"
      :loading="studentsStatus === 'pending'"
      searchable
      search-placeholder="Search students…"
      empty-icon="i-lucide-users"
      empty-text="No enrolled students found."
    />
  </div>

  <FeaturesAdminPassTypeEditPanel
    v-model:open="passTypeEditOpen"
    :pass-type="editingPassType"
    @saved="onPassTypeRowUpdated"
    @created="onPassTypeItemCreated"
  />

  <FeaturesAdminAssignmentEditPanel
    v-model:open="assignmentEditOpen"
    :assignment="editingAssignment"
    :pass-types="passTypesData?.data"
    @saved="onAssignmentSavedWithRefresh"
    @created="onAssignmentItemCreated"
  />

  <FeaturesDashboardPlatformApiKeyModal
    v-model:open="apiKeyModalOpen"
    :platform-name="platformName"
    :loading="isSavingApiKey"
    :has-api-key="hasApiKey"
    :is-expired="isTokenExpired"
    :expired-at="tokenExpiredAt"
    :token-error="tokenError"
    :token-updated-at="tokenUpdatedAt"
    @save="saveApiKey"
  />

  <FeaturesDashboardAssignmentRedemptionsModal
    v-model:open="assignmentRedemptionsOpen"
    :assignment="selectedAssignmentForRedemptions"
  />

  <FeaturesDashboardStudentRedemptionsModal
    v-model:open="studentRedemptionsOpen"
    :student="selectedStudentForRedemptions"
    :assignments="assignmentsData?.data || []"
    :course-id="courseId"
    @saved="onStudentBalancesUpdated"
  />

  <FeaturesDashboardRosterSyncModal
    v-model:open="rosterSyncModalOpen"
    :show-details="true"
    @synced="onRosterSynced"
  />

  <FeaturesTeacherTeacherGtaShiftsSection
    v-if="courseId"
    :course-id="courseId"
    :interview-location="currentInterviewLocation"
    :interview-lead-time-minutes="currentInterviewLeadTimeMinutes"
    @update:location="onCourseSettingsSaved"
    @update:lead-time="onCourseLeadTimeSaved"
  />

  <FeaturesCourseSettingsModal
    v-if="courseId"
    v-model:open="courseSettingsOpen"
    :course-id="courseId"
    :initial-location="currentInterviewLocation"
    :initial-lead-time-minutes="currentInterviewLeadTimeMinutes"
    :initial-cbtf-title-pattern="currentCbtfTitlePattern"
    :initial-interview-title-pattern="currentInterviewTitlePattern"
    @saved="onCourseSettingsSaved"
  />

  <FeaturesGtaStudentAssignmentNoticeModal
    v-if="courseId"
    v-model:open="noticeModalOpen"
    :course-id="courseId"
    :initial-assignment-id="selectedAssignmentForNotices?.id"
    :assignments="selectedAssignmentForNotices ? [{ id: selectedAssignmentForNotices.id, title: selectedAssignmentForNotices.title }] : undefined"
  />
</template>

<script setup lang="ts">
import type { PassTypeData } from '@@/shared/models/pass'
import type { AssignmentRow } from '@@/shared/models/assignment'
import type { TableColumn, DropdownMenuItem } from '@nuxt/ui'
import type { CourseSectionRow } from '@@/shared/models/section'
import FeaturesCourseSettingsModal from '~/components/features/course/CourseSettingsModal.vue'
import FeaturesTeacherTeacherGtaShiftsSection from '~/components/features/teacher/TeacherGtaShiftsSection.vue'
import FeaturesGtaStudentAssignmentNoticeModal from '~/components/features/gta/StudentAssignmentNoticeModal.vue'

import { formatDate } from '~/utils/date'
import {
  filterTeacherAssignments,
  DEFAULT_ASSIGNMENT_FILTERS,
  type AssignmentFilterCriteria
} from '@@/shared/utils/assignment-filters'
// Feature Composables
import { useTeacherDashboard } from '~/composables/features/useTeacherDashboard'
import { useStudentView } from '~/composables/features/useStudentView'

const { t } = useI18n()
const { enterStudentView } = useStudentView()

const props = defineProps<{
  courseId?: string | null
  courseTitle?: string | null
  courseCode?: string | null
  isAdmin: boolean
  interviewLocation?: string | null
  interviewLeadTimeMinutes?: number | null
  cbtfTitlePattern?: string | null
  interviewTitlePattern?: string | null
}>()

const courseSettingsOpen = ref(false)
const savedLocationOverride = ref<string | null>(null)
const savedLeadTimeOverride = ref<number | null | undefined>(undefined)
const savedCbtfPatternOverride = ref<string | null>(null)
const savedInterviewPatternOverride = ref<string | null>(null)

const currentInterviewLocation = computed(
  () => savedLocationOverride.value ?? props.interviewLocation ?? null
)
const currentInterviewLeadTimeMinutes = computed(() =>
  savedLeadTimeOverride.value !== undefined
    ? savedLeadTimeOverride.value
    : (props.interviewLeadTimeMinutes ?? null)
)
const currentCbtfTitlePattern = computed(
  () => savedCbtfPatternOverride.value ?? props.cbtfTitlePattern ?? null
)
const currentInterviewTitlePattern = computed(
  () => savedInterviewPatternOverride.value ?? props.interviewTitlePattern ?? null
)

const onCourseSettingsSaved = (
  payload:
    | {
        location?: string | null
        interviewLeadTimeMinutes?: number | null
        cbtfTitlePattern?: string | null
        interviewTitlePattern?: string | null
      }
    | string
    | null
) => {
  if (typeof payload === 'string' || payload === null) {
    savedLocationOverride.value = payload
  } else {
    savedLocationOverride.value = payload.location ?? null
    if (payload.interviewLeadTimeMinutes !== undefined) {
      savedLeadTimeOverride.value = payload.interviewLeadTimeMinutes
    }
    savedCbtfPatternOverride.value = payload.cbtfTitlePattern ?? null
    savedInterviewPatternOverride.value = payload.interviewTitlePattern ?? null
  }
}

const onCourseLeadTimeSaved = (leadTimeMinutes: number | null) => {
  savedLeadTimeOverride.value = leadTimeMinutes
}

const {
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
  saveApiKey,
  syncAssignments,
  resyncAssignmentCbtfOverrides,
  resyncAssignmentPassPort,
  exportAssignmentInterviews,
  exportAssignmentPasses,
  toggleAssignmentPublish,
  deletePassType
} = useTeacherDashboard()

const noticeModalOpen = ref(false)
const selectedAssignmentForNotices = ref<AssignmentRow | null>(null)

const openStaffNoticesUpload = (assignment: AssignmentRow) => {
  selectedAssignmentForNotices.value = assignment
  noticeModalOpen.value = true
}

// Handle in-place update and background sync when a student's pass pool balances are edited
const onStudentBalancesUpdated = (newBalances: StudentPassBalance[]) => {
  if (selectedStudentForRedemptions.value) {
    selectedStudentForRedemptions.value.passBalances = newBalances
  }
  if (studentsData.value?.data && selectedStudentForRedemptions.value) {
    const student = studentsData.value.data.find(
      (s) => s.userId === selectedStudentForRedemptions.value?.userId
    )
    if (student) {
      student.passBalances = newBalances
    }
  }
  refreshStudents()
}

// When an assignment is saved with eligibility changes, do a full refresh
// instead of in-place update since eligibility data comes from the server
const onAssignmentSavedWithRefresh = () => {
  onAssignmentItemCreated()
}

const passTypeColumns: TableColumn<PassTypeData>[] = [
  {
    accessorKey: 'name',
    header: 'Name'
  },
  {
    accessorKey: 'initialBalance',
    header: 'Initial Balance'
  },
  {
    accessorKey: 'hoursPerPass',
    header: 'Hours/Pass'
  },
  {
    accessorKey: 'extensionOnly',
    header: 'Policy',
    cell: ({ row }) => {
      const ext = row.original.extensionOnly
      const cutoff = row.original.extendsCutoffOnly
      const req = row.original.allowRequests
      const tags = []
      if (cutoff) tags.push('Cutoff Only')
      else if (ext) tags.push('Extension Only')
      if (req) tags.push('Requests Allowed')
      return tags.join(', ') || 'Standard'
    }
  },
  actionsColumn<PassTypeData>((row) => [
    [{ label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openPassTypeEdit(row.original) }],
    [
      {
        label: 'Delete',
        icon: 'i-lucide-trash-2',
        color: 'error' as const,
        onSelect: async () => {
          if (confirm('Are you sure you want to delete this pass type?')) {
            await deletePassType(row.original.id)
          }
        }
      }
    ]
  ])
]

const assignmentFilters = ref<AssignmentFilterCriteria>({
  ...DEFAULT_ASSIGNMENT_FILTERS
})

const isDefaultFilters = computed(() => {
  return (
    assignmentFilters.value.published === DEFAULT_ASSIGNMENT_FILTERS.published &&
    assignmentFilters.value.unpublished === DEFAULT_ASSIGNMENT_FILTERS.unpublished &&
    assignmentFilters.value.active === DEFAULT_ASSIGNMENT_FILTERS.active &&
    assignmentFilters.value.expired === DEFAULT_ASSIGNMENT_FILTERS.expired &&
    assignmentFilters.value.cbtf === DEFAULT_ASSIGNMENT_FILTERS.cbtf &&
    assignmentFilters.value.interviews === DEFAULT_ASSIGNMENT_FILTERS.interviews &&
    assignmentFilters.value.standard === DEFAULT_ASSIGNMENT_FILTERS.standard
  )
})

const resetAssignmentFilters = () => {
  assignmentFilters.value = { ...DEFAULT_ASSIGNMENT_FILTERS }
}

const assignmentFilterMenuItems = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: 'Lifecycle & Status',
      type: 'label' as const
    },
    {
      label: 'Published',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.published ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.published = val
      },
      onSelect: (e: Event) => e.preventDefault()
    },
    {
      label: 'Unpublished',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.unpublished ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.unpublished = val
      },
      onSelect: (e: Event) => e.preventDefault()
    },
    {
      label: 'Active (Current)',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.active ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.active = val
      },
      onSelect: (e: Event) => e.preventDefault()
    },
    {
      label: 'Expired (Past Cutoff)',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.expired ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.expired = val
      },
      onSelect: (e: Event) => e.preventDefault()
    }
  ],
  [
    {
      label: 'Modality',
      type: 'label' as const
    },
    {
      label: 'CBTF Exams',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.cbtf ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.cbtf = val
      },
      onSelect: (e: Event) => e.preventDefault()
    },
    {
      label: 'TA Interviews',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.interviews ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.interviews = val
      },
      onSelect: (e: Event) => e.preventDefault()
    },
    {
      label: 'Standard Coursework',
      type: 'checkbox' as const,
      checked: assignmentFilters.value.standard ?? true,
      onUpdateChecked: (val: boolean) => {
        assignmentFilters.value.standard = val
      },
      onSelect: (e: Event) => e.preventDefault()
    }
  ],
  [
    {
      label: 'Reset to default',
      icon: 'i-lucide-rotate-ccw',
      disabled: isDefaultFilters.value,
      onSelect: () => resetAssignmentFilters()
    }
  ]
])

const sortedAssignments = computed(() => {
  if (!assignmentsData.value?.data) return []

  const filtered = filterTeacherAssignments(
    assignmentsData.value.data,
    assignmentFilters.value
  )

  return [...filtered]
    .sort((a, b) => {
      // Priority 1: Eligible for redemption first
      const aEligible = (a.eligiblePassTypeNames?.length ?? 0) > 0
      const bEligible = (b.eligiblePassTypeNames?.length ?? 0) > 0

      if (aEligible && !bEligible) return -1
      if (!aEligible && bEligible) return 1

      // Priority 2: Due Date Ascending (Nulls last)
      if (!a.dueDate) return 1
      if (!b.dueDate) return -1

      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    })
    .map((a) => ({
      ...a,
      highlight: (a.eligiblePassTypeNames?.length ?? 0) > 0
    }))
})

const assignmentRowClass = (row: { original: AssignmentRow }) => {
  if (row.original.highlight) {
    return 'bg-primary-50/50 dark:bg-primary-900/10 border-l-4 border-l-primary-500 dark:border-l-primary-400'
  }
  return 'border-l-4 border-l-transparent opacity-75 hover:opacity-100 transition-opacity'
}

const assignmentColumns: TableColumn<AssignmentRow>[] = [
  {
    accessorKey: 'title',
    header: 'Title',
    cell: ({ row }) => {
      const isEligible = (row.original.eligiblePassTypeNames?.length ?? 0) > 0
      const isHidden =
        row.original.availableFrom && new Date(row.original.availableFrom) > new Date()
      const isUnpublished = row.original.published === false

      return h('div', { class: 'flex items-center gap-2' }, [
        isUnpublished &&
          h(
            resolveComponent('UBadge'),
            {
              color: 'neutral',
              variant: 'subtle',
              size: 'sm',
              class: 'font-normal'
            },
            () => [
              h(resolveComponent('UIcon'), {
                name: 'i-lucide-eye-off',
                class: 'w-3 h-3 mr-1 text-neutral-500'
              }),
              'Unpublished'
            ]
          ),
        !isUnpublished &&
          isHidden &&
          h(
            resolveComponent('UTooltip'),
            { text: 'Hidden from students (Availability date in future)' },
            () => [
              h(resolveComponent('UIcon'), {
                name: 'i-lucide-clock',
                class: 'w-4 h-4 text-neutral-400 dark:text-neutral-500'
              })
            ]
          ),
        row.original.isSchedulable &&
          h(
            resolveComponent('UBadge'),
            {
              color: 'primary',
              variant: 'subtle',
              size: 'sm',
              class: 'font-normal'
            },
            () => [
              h(resolveComponent('UIcon'), {
                name: 'i-lucide-landmark',
                class: 'w-3 h-3 mr-1 text-primary-500'
              }),
              'CBTF'
            ]
          ),
        h(
          'button',
          {
            type: 'button',
            class: [
              'text-left hover:underline focus:outline-none transition-colors cursor-pointer',
              isEligible
                ? 'font-bold text-gray-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400'
                : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white',
              isUnpublished ? 'opacity-60 line-through' : ''
            ],
            onClick: () => openAssignmentRedemptions(row.original)
          },
          row.getValue('title') || '—'
        )
      ])
    }
  },
  {
    accessorKey: 'eligiblePassTypeNames',
    header: 'Pass Type(s)',
    cell: ({ row }) => {
      const names = row.original.eligiblePassTypeNames || []
      if (!names.length) return '—'

      return h(
        'div',
        { class: 'flex flex-wrap gap-3' },
        names.map((name: string) =>
          h(
            'div',
            {
              class:
                'flex items-center gap-1.5 text-primary-600 dark:text-primary-400 font-medium text-sm'
            },
            [h(resolveComponent('UIcon'), { name: 'i-lucide-ticket', class: 'w-4 h-4' }), name]
          )
        )
      )
    }
  },
  {
    accessorKey: 'dueDate',
    header: 'Due Date',
    cell: ({ row }) => {
      const isEligible = (row.original.eligiblePassTypeNames?.length ?? 0) > 0
      const content = formatDate(row.getValue('dueDate')) || '—'
      return h('span', { class: isEligible ? '' : 'text-gray-400 dark:text-gray-500' }, content)
    }
  },
  {
    accessorKey: 'availableFrom',
    header: 'Available From',
    cell: ({ row }) => {
      const isEligible = (row.original.eligiblePassTypeNames?.length ?? 0) > 0
      const content = formatDate(row.getValue('availableFrom')) || '—'
      return h('span', { class: isEligible ? '' : 'text-gray-400 dark:text-gray-500' }, content)
    }
  },
  actionsColumn<AssignmentRow>((row) => {
    const actions: DropdownMenuItem[] = [
      {
        label: 'View Redemptions',
        icon: 'i-lucide-history',
        onSelect: () => openAssignmentRedemptions(row.original)
      },
      {
        label: 'Upload Staff Notices',
        icon: 'i-lucide-file-text',
        onSelect: () => openStaffNoticesUpload(row.original)
      },
      {
        label: row.original.published === false ? 'Publish' : 'Unpublish',
        icon: row.original.published === false ? 'i-lucide-eye' : 'i-lucide-eye-off',
        onSelect: () => toggleAssignmentPublish(row.original)
      },
      {
        label: 'Edit',
        icon: 'i-lucide-pencil',
        onSelect: () => openAssignmentEdit(row.original)
      }
    ]

    actions.push({
      label: 'Export Passes (CSV)',
      icon: 'i-lucide-download',
      onSelect: () => exportAssignmentPasses(row.original)
    })

    if (row.original.hasInterviews) {
      actions.push({
        label: 'Export Interviews (CSV)',
        icon: 'i-lucide-download',
        onSelect: () => exportAssignmentInterviews(row.original)
      })
    }

    if (row.original.isSchedulable) {
      actions.push({
        label: 'Resync Canvas Overrides',
        icon: 'i-lucide-refresh-cw',
        onSelect: () => resyncAssignmentCbtfOverrides(row.original)
      })
    }


    if (row.original.toolSupportsPassport) {
      actions.push({
        label: 'Sync PassPort',
        icon: 'i-lucide-refresh-cw',
        onSelect: () => resyncAssignmentPassPort(row.original)
      })
    }

    return [actions]
  })
]

const sectionColumns: TableColumn<CourseSectionRow>[] = [
  {
    accessorKey: 'name',
    header: 'Section Name',
    cell: ({ row }) => {
      return h('div', { class: 'flex items-center gap-2' }, [
        h(resolveComponent('UIcon'), {
          name: 'i-lucide-layers',
          class: 'w-4 h-4 text-primary-500'
        }),
        h(
          'span',
          { class: 'font-semibold text-neutral-900 dark:text-neutral-100' },
          row.getValue('name') || '—'
        )
      ])
    }
  },
  {
    accessorKey: 'canvasSectionId',
    header: 'Canvas ID',
    cell: ({ row }) => {
      return h(
        'span',
        { class: 'font-mono text-xs text-neutral-600 dark:text-neutral-400' },
        row.getValue('canvasSectionId') || '—'
      )
    }
  },
  {
    accessorKey: 'totalStudents',
    header: 'Enrolled Students',
    cell: ({ row }) => {
      const count = row.getValue('totalStudents') || 0
      return h('div', { class: 'flex items-center gap-1.5' }, [
        h(resolveComponent('UIcon'), {
          name: 'i-lucide-users',
          class: 'w-3.5 h-3.5 text-neutral-400'
        }),
        h(
          'span',
          {
            class:
              count > 0 ? 'font-medium text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
          },
          `${count} student${count === 1 ? '' : 's'}`
        )
      ])
    }
  },
  {
    accessorKey: 'totalOverrides',
    header: 'Section Overrides',
    cell: ({ row }) => {
      const count = row.getValue('totalOverrides') || 0
      return h('div', { class: 'flex items-center gap-1.5' }, [
        h(resolveComponent('UIcon'), {
          name: 'i-lucide-calendar-clock',
          class: 'w-3.5 h-3.5 text-neutral-400'
        }),
        h(
          'span',
          {
            class:
              count > 0 ? 'font-medium text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
          },
          `${count} override${count === 1 ? '' : 's'}`
        )
      ])
    }
  }
]

const studentColumns: TableColumn<StudentRosterRow>[] = [
  {
    accessorKey: 'studentName',
    header: 'Student',
    cell: ({ row }) => {
      const name = row.getValue('studentName') || '—'
      const email = row.original.studentEmail
      return h('div', { class: 'flex flex-col items-start' }, [
        h(
          'button',
          {
            type: 'button',
            class:
              'text-left font-semibold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-xs transition-colors',
            onClick: () => openStudentRedemptions(row.original)
          },
          name
        ),
        email && h('span', { class: 'text-xs text-neutral-500 dark:text-neutral-400' }, email)
      ])
    }
  },
  {
    accessorKey: 'sectionName',
    header: 'Section',
    cell: ({ row }) => row.getValue('sectionName') || '—'
  },
  {
    accessorKey: 'passBalances',
    header: 'Pass Balances',
    cell: ({ row }) => {
      const balances = row.original.passBalances || []
      if (!balances.length) return '—'

      return h(
        'div',
        { class: 'flex flex-wrap gap-2' },
        balances.map((pb: StudentPassBalance) =>
          h(
            'div',
            {
              class:
                'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-primary-50 dark:bg-primary-950/50 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800'
            },
            [
              h(resolveComponent('UIcon'), { name: 'i-lucide-ticket', class: 'w-3 h-3' }),
              h('span', `${pb.passTypeName}:`),
              h('span', { class: 'font-bold' }, `${pb.balance}`),
              h(
                'span',
                { class: 'text-neutral-400 dark:text-neutral-500 text-[10px]' },
                `/ ${pb.initialBalance}`
              )
            ]
          )
        )
      )
    }
  },
  {
    accessorKey: 'totalRedemptions',
    header: 'Redemptions',
    cell: ({ row }) => {
      const count = row.getValue('totalRedemptions') || 0
      return h(
        'span',
        {
          class:
            count > 0 ? 'font-semibold text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
        },
        `${count} redeemed`
      )
    }
  },
  actionsColumn<StudentRosterRow>((row) => [
    [
      {
        label: 'View History',
        icon: 'i-lucide-history',
        onSelect: () => openStudentRedemptions(row.original)
      }
    ]
  ])
]
</script>
