import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import PlatformApiKeyModal from '~/components/features/dashboard/PlatformApiKeyModal.vue'

describe('PlatformApiKeyModal.vue', () => {
  const stubs = {
    UModal: {
      props: ['open', 'title', 'description'],
      emits: ['update:open'],
      template:
        '<div v-if="open" data-testid="modal"><h3>{{ title }}</h3><p>{{ description }}</p><slot name="body" /><slot name="footer" /></div>'
    },
    UIcon: true,
    UFormField: {
      props: ['label', 'error', 'help'],
      template: '<div><label>{{ label }}</label><slot /><span v-if="error">{{ error }}</span></div>'
    },
    UInput: {
      props: ['modelValue', 'type', 'placeholder', 'disabled'],
      emits: ['update:modelValue', 'input'],
      template:
        '<input :value="modelValue" :type="type" :placeholder="placeholder" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value); $emit(\'input\')" />'
    },
    UButton: {
      props: ['label', 'disabled', 'loading'],
      emits: ['click'],
      template: '<button :disabled="disabled" @click="$emit(\'click\')">{{ label }}</button>'
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders initial setup state when no API key is configured', () => {
    const wrapper = mount(PlatformApiKeyModal, {
      props: {
        open: true,
        platformName: 'Canvas',
        hasApiKey: false,
        isExpired: false
      },
      global: { stubs }
    })

    expect(wrapper.text()).toContain('Enable Canvas Assignment Sync')
    expect(wrapper.text()).toContain('Save & Enable Sync')
    expect(wrapper.text()).not.toContain('Access Token Active')
    expect(wrapper.text()).not.toContain('Access Token Expired')
  })

  it('renders active status banner when token is valid', () => {
    const wrapper = mount(PlatformApiKeyModal, {
      props: {
        open: true,
        platformName: 'Canvas',
        hasApiKey: true,
        isExpired: false,
        tokenUpdatedAt: '2026-11-29T15:00:00Z'
      },
      global: { stubs }
    })

    expect(wrapper.text()).toContain('Manage Canvas API Token')
    expect(wrapper.text()).toContain('Canvas Access Token Active')
    expect(wrapper.text()).toContain('Update Token & Sync')
  })

  it('renders expired warning banner with error details when token is expired', () => {
    const wrapper = mount(PlatformApiKeyModal, {
      props: {
        open: true,
        platformName: 'Canvas',
        hasApiKey: true,
        isExpired: true,
        expiredAt: '2026-11-30T05:00:00Z',
        tokenError: 'Expired access token.'
      },
      global: { stubs }
    })

    expect(wrapper.text()).toContain('Update Expired Canvas API Token')
    expect(wrapper.text()).toContain('Canvas Access Token Expired')
    expect(wrapper.text()).toContain('Expired access token.')
    expect(wrapper.text()).toContain('Update Token & Sync')
  })

  it('emits save with trimmed token on submit', async () => {
    const wrapper = mount(PlatformApiKeyModal, {
      props: {
        open: true,
        platformName: 'Canvas',
        hasApiKey: true,
        isExpired: true
      },
      global: { stubs }
    })

    const input = wrapper.find('input')
    await input.setValue('  7~new-valid-token  ')

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('Update Token'))
    await submitBtn?.trigger('click')

    expect(wrapper.emitted('save')).toEqual([['7~new-valid-token']])
  })
})
