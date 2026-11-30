<template>
  <UModal v-model:open="isOpen" :title="modalTitle" :description="modalDescription">
    <template #body>
      <div class="space-y-5">
        <!-- Token Status Banner -->
        <div
          v-if="isExpired"
          class="p-4 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 space-y-1.5 text-sm"
        >
          <div class="flex items-center gap-2 font-semibold text-red-800 dark:text-red-300">
            <UIcon name="i-lucide-alert-triangle" class="w-4 h-4 shrink-0" />
            <span>{{ platformName || 'Canvas' }} Access Token Expired</span>
          </div>
          <p class="text-xs leading-relaxed">
            Your saved token was rejected by {{ platformName || 'Canvas' }} and is currently
            disabled for automatic syncs and CBTF overrides.
            <span v-if="formattedExpiredAt"> (Detected/Expired: {{ formattedExpiredAt }})</span>
          </p>
          <p
            v-if="tokenError"
            class="text-xs font-mono bg-red-100/80 dark:bg-red-900/40 px-2 py-1 rounded"
          >
            {{ tokenError }}
          </p>
        </div>

        <div
          v-else-if="hasApiKey"
          class="p-4 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 space-y-1 text-sm"
        >
          <div class="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
            <UIcon name="i-lucide-check-circle-2" class="w-4 h-4 shrink-0" />
            <span>{{ platformName || 'Canvas' }} Access Token Active</span>
          </div>
          <p class="text-xs leading-relaxed">
            Your token is configured and active.
            <span v-if="formattedUpdatedAt"> Last updated: {{ formattedUpdatedAt }}.</span>
            Paste a new token below if you want to rotate or replace it.
          </p>
        </div>

        <!-- Instructions Card -->
        <div
          class="p-4 bg-neutral-50 dark:bg-neutral-800/50 rounded-lg border border-neutral-200 dark:border-neutral-700 space-y-2 text-sm"
        >
          <div class="flex items-center gap-2 font-medium text-neutral-900 dark:text-neutral-100">
            <UIcon name="i-lucide-info" class="w-4 h-4 text-primary-500" />
            <span>{{ platformName || 'Canvas' }} API Access Token</span>
          </div>
          <p class="text-neutral-600 dark:text-neutral-300 text-xs sm:text-sm leading-relaxed">
            An access token is required to automatically import and synchronize assignments and due
            dates from {{ platformName || 'Canvas' }}.
          </p>
          <p class="text-neutral-600 dark:text-neutral-300 text-xs sm:text-sm leading-relaxed">
            If you do not have a Canvas access token but believe you need one, please consult with
            <strong>Bob Edmison</strong> (<a
              href="mailto:bedmison@vt.edu"
              class="text-primary-600 dark:text-primary-400 font-medium hover:underline"
              >bedmison@vt.edu</a
            >).
          </p>
        </div>

        <!-- Token Input Form -->
        <form @submit.prevent="handleSubmit">
          <UFormField
            label="API Access Token"
            name="apiKey"
            required
            :error="error"
            help="Your token is stored securely and used exclusively to synchronize assignment dates."
          >
            <div class="relative w-full">
              <UInput
                v-model="apiKey"
                :type="showKey ? 'text' : 'password'"
                placeholder="Paste token here (e.g., 7~...)"
                class="w-full font-mono text-sm"
                size="lg"
                autocomplete="off"
                :disabled="loading"
                @input="error = ''"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer focus:outline-none"
                tabindex="-1"
                @click="showKey = !showKey"
              >
                <UIcon :name="showKey ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="w-4 h-4" />
              </button>
            </div>
          </UFormField>
        </form>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-3 w-full">
        <UButton
          label="Cancel"
          color="neutral"
          variant="ghost"
          :disabled="loading"
          @click="handleCancel"
        />
        <UButton
          :label="submitButtonLabel"
          color="primary"
          icon="i-lucide-check"
          :loading="loading"
          :disabled="!apiKey.trim()"
          @click="handleSubmit"
        />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { formatDateInTz } from '@@/shared/utils/timezone'

const props = withDefaults(
  defineProps<{
    open?: boolean
    platformName?: string | null
    loading?: boolean
    hasApiKey?: boolean
    isExpired?: boolean
    expiredAt?: string | null
    tokenError?: string | null
    tokenUpdatedAt?: string | null
  }>(),
  {
    open: false,
    platformName: 'Canvas',
    loading: false,
    hasApiKey: false,
    isExpired: false,
    expiredAt: null,
    tokenError: null,
    tokenUpdatedAt: null
  }
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'save', apiKey: string): void
}>()

const isOpen = computed({
  get: () => props.open,
  set: (value: boolean) => emit('update:open', value)
})

const apiKey = ref('')
const showKey = ref(false)
const error = ref('')

const formattedExpiredAt = computed(() =>
  props.expiredAt ? formatDateInTz(props.expiredAt) : ''
)
const formattedUpdatedAt = computed(() =>
  props.tokenUpdatedAt ? formatDateInTz(props.tokenUpdatedAt) : ''
)

const modalTitle = computed(() => {
  const name = props.platformName || 'Canvas'
  if (props.isExpired) return `Update Expired ${name} API Token`
  if (props.hasApiKey) return `Manage ${name} API Token`
  return `Enable ${name} Assignment Sync`
})

const modalDescription = computed(() => {
  const name = props.platformName || 'Canvas'
  if (props.hasApiKey) {
    return `View your ${name} API Access Token status or enter a new token to replace it.`
  }
  return `Enter your ${name} API Access Token to automatically import and sync assignments.`
})

const submitButtonLabel = computed(() =>
  props.hasApiKey ? 'Update Token & Sync' : 'Save & Enable Sync'
)

// Reset form when modal closes or opens
watch(
  () => props.open,
  (val) => {
    if (val) {
      apiKey.value = ''
      showKey.value = false
      error.value = ''
    }
  }
)

function handleSubmit() {
  const trimmed = apiKey.value.trim()
  if (!trimmed) {
    error.value = 'Please enter a valid API access token.'
    return
  }
  error.value = ''
  emit('save', trimmed)
}

function handleCancel() {
  emit('update:open', false)
}
</script>
