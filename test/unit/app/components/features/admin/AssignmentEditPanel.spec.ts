import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import AssignmentEditPanel from '~/components/features/admin/AssignmentEditPanel.vue'

vi.stubGlobal('useTemplateRef', () => ref(null))

const mockNotifications = {
  success: vi.fn(),
  error: vi.fn()
}
vi.stubGlobal('useNotifications', () => mockNotifications)

const mockToast = {
  add: vi.fn()
}
vi.stubGlobal('useToast', () => mockToast)

const mockToastHelpers = {
  success: vi.fn(),
  showError: vi.fn()
}
vi.stubGlobal('useToastHelpers', () => mockToastHelpers)

const mockFetch = vi.fn().mockResolvedValue({})
vi.stubGlobal('$fetch', mockFetch)

const globalStubs = {
  USlideover: {
    template: '<div><slot name="body" /></div>'
  },
  UForm: {
    template: '<form @submit.prevent="$emit(\'submit\')"><slot /></form>'
  },
  UFormField: {
    template: '<div><slot /></div>'
  },
  USwitch: {
    props: ['modelValue'],
    template:
      '<input type="checkbox" role="switch" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />'
  },
  USelectMenu: {
    props: ['modelValue'],
    template: '<div class="select-menu" />'
  },
  BaseFormInput: {
    props: ['modelValue', 'label', 'name', 'type'],
    template:
      '<div class="base-form-input"><label>{{ label }}</label><input :name="name" :type="type || \'text\'" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" /></div>'
  },
  UBadge: {
    template: '<span class="badge"><slot /></span>'
  },
  UIcon: {
    template: '<span class="icon" />'
  }
}

describe('AssignmentEditPanel.vue - GTA Grading Interviews', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('populates GTA interview fields when opening in edit mode', async () => {
    const assignment = {
      id: 'asg-1',
      title: 'Project 1',
      canvasAssignmentId: 'canvas-101',
      dueDate: '2026-09-25T17:00:00.000Z',
      availableFrom: '2026-09-20T09:00:00.000Z',
      acceptUntil: '2026-09-26T23:59:00.000Z',
      hasInterviews: true,
      interviewWindowStart: '2026-09-21T09:00:00.000Z',
      interviewWindowEnd: '2026-09-25T17:00:00.000Z',
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: true,
        assignment,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    // Find the GTA interview inputs
    const inputs = wrapper.findAll('input')
    const startInput = inputs.find((i) => i.attributes('name') === 'interviewWindowStart')
    const endInput = inputs.find((i) => i.attributes('name') === 'interviewWindowEnd')

    expect(startInput).toBeDefined()
    expect(endInput).toBeDefined()
    expect(startInput?.element.value).toContain('2026-09-21')
    expect(endInput?.element.value).toContain('2026-09-25')
  })

  it('populates fields when panel is opened dynamically after mounting with open: false', async () => {
    const assignment = {
      id: 'asg-dynamic',
      title: 'Dynamic Project',
      canvasAssignmentId: 'canvas-999',
      dueDate: '2026-09-25T17:00:00.000Z',
      availableFrom: '2026-09-20T09:00:00.000Z',
      acceptUntil: '2026-09-26T23:59:00.000Z',
      hasInterviews: true,
      interviewWindowStart: '2026-09-21T09:00:00.000Z',
      interviewWindowEnd: '2026-09-25T17:00:00.000Z',
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: false,
        assignment: null,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    // Parent simulates clicking "Edit" on row
    await wrapper.setProps({
      open: true,
      assignment
    })
    await flushPromises()

    const inputs = wrapper.findAll('input')
    const titleInput = inputs.find((i) => i.attributes('name') === 'title')
    expect(titleInput?.element.value).toBe('Dynamic Project')

    const form = wrapper.find('form')
    await form.trigger('submit')
    await flushPromises()

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/assignments/asg-dynamic',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          title: 'Dynamic Project',
          canvasAssignmentId: 'canvas-999',
          hasInterviews: true
        })
      })
    )
  })

  it('submits updated hasInterviews and window dates on submit', async () => {
    const assignment = {
      id: 'asg-1',
      title: 'Project 1',
      canvasAssignmentId: 'canvas-101',
      dueDate: null,
      availableFrom: null,
      acceptUntil: null,
      hasInterviews: true,
      interviewWindowStart: '2026-09-21T09:00:00.000Z',
      interviewWindowEnd: '2026-09-25T17:00:00.000Z',
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: true,
        assignment,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    const form = wrapper.find('form')
    await form.trigger('submit')
    await flushPromises()

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/assignments/asg-1',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          hasInterviews: true,
          interviewWindowStart: expect.any(String),
          interviewWindowEnd: expect.any(String)
        })
      })
    )
  })

  it('populates and submits cbtfDurationMinutes for schedulable assignments', async () => {
    const assignment = {
      id: 'asg-cbtf',
      title: 'Quiz 1',
      dueDate: null,
      availableFrom: null,
      acceptUntil: null,
      isSchedulable: true,
      cbtfDurationMinutes: 30,
      scheduleWindowStart: '2026-09-21T09:00:00.000Z',
      scheduleWindowEnd: '2026-09-25T17:00:00.000Z',
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: true,
        assignment: assignment as any,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    const form = wrapper.find('form')
    await form.trigger('submit')
    await flushPromises()

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/assignments/asg-cbtf',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          isSchedulable: true,
          cbtfDurationMinutes: 30
        })
      })
    )
  })

  it('toggles cbtfDurationMinutes from 60 to 30 on button click', async () => {
    const assignment = {
      id: 'asg-cbtf-default',
      title: 'Exam 1',
      dueDate: null,
      availableFrom: null,
      acceptUntil: null,
      isSchedulable: true,
      cbtfDurationMinutes: 60,
      scheduleWindowStart: '2026-09-21T09:00:00.000Z',
      scheduleWindowEnd: '2026-09-25T17:00:00.000Z',
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: true,
        assignment: assignment as any,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    // Find all buttons in the form; the 30-minute button contains "30 Minutes"
    const buttons = wrapper.findAll('button')
    const button30 = buttons.find((b) => b.text().includes('30 Minutes'))
    expect(button30).toBeDefined()

    await button30?.trigger('click')
    await flushPromises()

    const form = wrapper.find('form')
    await form.trigger('submit')
    await flushPromises()

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/assignments/asg-cbtf-default',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          isSchedulable: true,
          cbtfDurationMinutes: 30
        })
      })
    )
  })

  it('defaults requireInterviewForPass to true and allows toggling it off when hasInterviews is enabled', async () => {
    const assignment = {
      id: 'asg-interview-toggle',
      title: 'Project 2',
      dueDate: null,
      availableFrom: null,
      acceptUntil: null,
      hasInterviews: true,
      eligibilities: []
    }

    const wrapper = mount(AssignmentEditPanel, {
      props: {
        open: true,
        assignment: assignment as any,
        courseId: 'course-1',
        passTypes: []
      },
      global: {
        stubs: globalStubs
      }
    })

    await flushPromises()

    const switches = wrapper.findAll('input[role="switch"]')
    // The last switch rendered inside the v-if="state.hasInterviews" block is requireInterviewForPass
    const requireSwitch = switches[switches.length - 1]
    expect(requireSwitch).toBeDefined()
    expect((requireSwitch!.element as HTMLInputElement).checked).toBe(true)

    await requireSwitch!.setValue(false)
    await flushPromises()

    const form = wrapper.find('form')
    await form.trigger('submit')
    await flushPromises()

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/assignments/asg-interview-toggle',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          hasInterviews: true,
          requireInterviewForPass: false
        })
      })
    )
  })
})
