import { createError } from 'h3'
import {
  executeWithCanvasRateLimiter,
  CANVAS_INTER_PAGE_DELAY_MS
} from '@@/server/utils/canvas-rate-limiter'

export interface CanvasAssignmentOverride {
  id: number
  assignment_id: number
  title: string
  created_at?: string
  updated_at?: string
  due_at?: string | null
  all_day?: boolean
  all_day_date?: string | null
  unlock_at?: string | null
  lock_at?: string | null
  course_section_id?: number | null
  group_id?: number | null
  student_ids?: number[]
}

export interface CanvasSectionStudent {
  id: number
  name?: string
  sortable_name?: string
  short_name?: string
  login_id?: string
  email?: string
  enrollments?: Array<{
    id: number
    user_id: number
    course_section_id: number
    role?: string
    type?: string
    enrollment_state?: string
  }>
}

export interface CanvasSection {
  id: number
  name: string
  course_id: number
  sis_section_id?: string | null
  integration_id?: string | null
  start_at?: string | null
  end_at?: string | null
  total_students?: number
  students?: CanvasSectionStudent[]
  enrollments?: Array<{
    id: number
    user_id: number
    course_section_id: number
    role: string
    type: string
    user?: {
      id?: number
      name?: string
      login_id?: string
      email?: string
    }
  }>
}

export interface CanvasEnrollment {
  id: number
  user_id: number
  course_id: number
  course_section_id: number
  enrollment_state?: string
  type: string
  role?: string
  user?: {
    id: number
    name?: string
    sortable_name?: string
    short_name?: string
    login_id?: string
    email?: string
  }
}

export interface CanvasExternalToolTagAttributes {
  url?: string
  new_tab?: boolean
  resource_link_id?: string
  content_type?: string
  content_id?: number
  external_data?: string
}

export interface CanvasAssignment {
  id: number
  name: string
  description?: string
  created_at?: string
  updated_at?: string
  due_at: string | null
  lock_at: string | null
  unlock_at: string | null
  has_submitted_submissions?: boolean
  points_possible?: number
  grading_type?: string
  submission_types: string[]
  published?: boolean
  html_url?: string
  url?: string
  has_overrides?: boolean
  all_dates?: any[]
  quiz_id?: number
  rubric?: any[]
  use_rubric_for_grading?: boolean
  rubric_settings?: any
  allowed_extensions?: string[]
  overrides?: CanvasAssignmentOverride[]
  external_tool_tag_attributes?: CanvasExternalToolTagAttributes
}

/**
 * Resolves the API domain for Canvas REST API requests.
 *
 * In commercial Canvas deployments (e.g. Canvas by Instructure), the LTI issuer
 * is often generic ('https://canvas.instructure.com'), but the actual tenant API calls
 * must go to the institution's specific domain (e.g. 'canvas.vt.edu').
 *
 * This function resolves the domain in order of precedence:
 * 1. An explicit, valid deploymentHost (if configured/resolved as a valid hostname)
 * 2. Hostname parsed from the platform's authEndpoint, tokenEndpoint, or jwksEndpoint
 * 3. Hostname parsed from the platform's issuer
 */
export function getPlatformCanvasDomain(
  platform: {
    issuer: string
    authEndpoint?: string | null
    tokenEndpoint?: string | null
    jwksEndpoint?: string | null
  },
  deploymentHost?: string | null
): string {
  // If deploymentHost is present and looks like a valid hostname (no colon, contains dot)
  if (deploymentHost) {
    const cleaned = deploymentHost
      .trim()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
    // Filter out internal GUIDs (which often have colons like "yDz0MxxBs02YM08vCb8fQ85ISbDXw62vLT6KiA6s:canvas-lms")
    if (cleaned && !cleaned.includes(':') && cleaned.includes('.')) {
      return cleaned
    }
  }

  // Next, extract hostname from platform entry points (tokenEndpoint, authEndpoint, jwksEndpoint)
  const endpoints = [platform.tokenEndpoint, platform.authEndpoint, platform.jwksEndpoint]
  for (const ep of endpoints) {
    if (ep) {
      try {
        const url = new URL(ep.startsWith('http') ? ep : `https://${ep}`)
        if (
          url.hostname &&
          !url.hostname.includes(':') &&
          url.hostname !== 'canvas.instructure.com'
        ) {
          return url.hostname
        }
      } catch {
        // Continue to next endpoint
      }
    }
  }

  // Fallback: use first valid endpoint hostname (even if canvas.instructure.com)
  for (const ep of endpoints) {
    if (ep) {
      try {
        const url = new URL(ep.startsWith('http') ? ep : `https://${ep}`)
        if (url.hostname) {
          return url.hostname
        }
      } catch {
        // Continue to next endpoint
      }
    }
  }

  // Final fallback: issuer hostname
  try {
    const url = new URL(
      platform.issuer.startsWith('http') ? platform.issuer : `https://${platform.issuer}`
    )
    return url.hostname
  } catch {
    return platform.issuer
  }
}

export interface CanvasRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  body?: any
  query?: Record<string, any>
  identityId?: string
  maxRetries?: number
  initialDelayMs?: number
  maxConcurrent?: number
}

export interface CanvasFetchResponse<T> {
  data: T
  status: number
  headers: Headers
}

/**
 * Centralized Canvas API Fetch Dispatcher (Technique B).
 * Routes all outbound requests through the in-memory rate limiter,
 * enforcing concurrency limits, proactive throttling, and exponential backoff.
 */
export async function canvasFetch<T = any>(
  url: string,
  accessToken: string,
  options: CanvasRequestOptions = {}
): Promise<CanvasFetchResponse<T>> {
  const rateLimitKey = options.identityId || accessToken

  return await executeWithCanvasRateLimiter(
    rateLimitKey,
    async () => {
      const response = await $fetch.raw<T>(url, {
        method: options.method || 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {})
        },
        body: options.body,
        query: options.query
      })

      return {
        response: {
          data: response._data as T,
          status: response.status,
          headers: response.headers
        },
        headers: response.headers
      }
    },
    {
      maxRetries: options.maxRetries,
      initialDelayMs: options.initialDelayMs,
      maxConcurrent: options.maxConcurrent
    }
  )
}

/**
 * Fetches assignments from the Canvas API for a specific course.
 * Handles pagination handling to get all assignments with inter-page pacing (Technique D).
 */
export async function fetchCanvasAssignments(
  domain: string,
  courseId: string,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasAssignment[]> {
  const assignments: CanvasAssignment[] = []
  let url = `https://${domain}/api/v1/courses/${courseId}/assignments?include[]=all_dates&include[]=overrides&override_assignment_dates=false&per_page=100`

  try {
    let isFirstPage = true
    while (url) {
      if (!isFirstPage) {
        await new Promise((resolve) => setTimeout(resolve, CANVAS_INTER_PAGE_DELAY_MS))
      }
      isFirstPage = false

      console.info(`[Canvas API] GET ${url}`)
      const response = await canvasFetch<CanvasAssignment[]>(url, accessToken, {
        identityId: options?.identityId
      })

      const records = response.data
      console.info(
        `[Canvas API] Status ${response.status}, received: ${Array.isArray(records) ? `${records.length} items` : typeof records}`
      )

      if (records && Array.isArray(records)) {
        assignments.push(...records)
      }

      // Parse Link header for pagination
      const linkHeader = response.headers.get('link')
      if (linkHeader) {
        const links = linkHeader.split(',')
        const nextLink = links.find((link) => link.includes('rel="next"'))
        if (nextLink) {
          const match = nextLink.match(/<([^>]+)>/)
          url = match ? match[1] : ''
        } else {
          url = ''
        }
      } else {
        url = ''
      }
    }
  } catch (error: any) {
    console.error('Error fetching Canvas assignments:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      statusMessage: 'Failed to fetch assignments from Canvas',
      data: error.data
    })
  }

  return assignments
}

export interface CanvasAuthErrorInfo {
  isAuthError: boolean
  isTokenExpiredOrInvalid: boolean
  message: string
  expiredAt: Date | null
}

/**
 * Inspects an error thrown by $fetch / canvasFetch to determine whether it is
 * a Canvas 401 authentication/authorization failure and extracts the error details.
 */
export function parseCanvasAuthError(err: any): CanvasAuthErrorInfo {
  const status = err?.status ?? err?.statusCode ?? err?.response?.status
  const isAuthError = status === 401

  const data = err?.data ?? err?.response?._data
  let message = err?.message || String(err)
  let expiredAt: Date | null = null

  if (data && Array.isArray(data.errors) && data.errors.length > 0) {
    const firstErr = data.errors[0]
    if (firstErr?.message) {
      message = firstErr.message
    }
    if (firstErr?.expired_at) {
      const parsed = new Date(firstErr.expired_at)
      if (!isNaN(parsed.getTime())) {
        expiredAt = parsed
      }
    }
  } else if (typeof data?.message === 'string' && data.message.trim()) {
    message = data.message
  }

  const lower = message.toLowerCase()
  const isTokenExpiredOrInvalid =
    isAuthError &&
    (lower.includes('expired access token') ||
      lower.includes('invalid access token') ||
      expiredAt !== null)

  return {
    isAuthError,
    isTokenExpiredOrInvalid,
    message,
    expiredAt
  }
}

/**
 * Fetches overrides for a single assignment directly from the Canvas API.
 */
export async function fetchCanvasAssignmentOverrides(
  domain: string,
  courseId: string,
  assignmentId: number | string,
  accessToken: string,
  options?: { identityId?: string; throwOnAuthError?: boolean }
): Promise<CanvasAssignmentOverride[]> {
  const url = `https://${domain}/api/v1/courses/${courseId}/assignments/${assignmentId}/overrides`
  try {
    const res = await canvasFetch<CanvasAssignmentOverride[]>(url, accessToken, {
      identityId: options?.identityId
    })
    return Array.isArray(res.data) ? res.data : []
  } catch (err: any) {
    if (options?.throwOnAuthError && parseCanvasAuthError(err).isAuthError) {
      throw err
    }
    console.warn(
      `[Canvas API] Could not fetch individual overrides for assignment ${assignmentId}:`,
      err.message
    )
    return []
  }
}

/**
 * Fetches sections (with enrollments) from the Canvas API for a specific course.
 * Uses pagination with inter-page pacing (Technique D).
 */
export async function fetchCanvasSections(
  domain: string,
  courseId: string,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasSection[]> {
  const sections: CanvasSection[] = []
  let url = `https://${domain}/api/v1/courses/${courseId}/sections?include[]=students&include[]=enrollments&per_page=100`

  try {
    let isFirstPage = true
    while (url) {
      if (!isFirstPage) {
        await new Promise((resolve) => setTimeout(resolve, CANVAS_INTER_PAGE_DELAY_MS))
      }
      isFirstPage = false

      console.info(`[Canvas API] GET ${url}`)
      const response = await canvasFetch<CanvasSection[]>(url, accessToken, {
        identityId: options?.identityId
      })

      const records = response.data
      console.info(
        `[Canvas API] Status ${response.status}, received: ${Array.isArray(records) ? `${records.length} sections` : typeof records}`
      )

      if (records && Array.isArray(records)) {
        sections.push(...records)
        if (records.length > 0) {
          const sample = records[0]
          const sampleStudentsCount = Array.isArray(sample.students) ? sample.students.length : 0
          const sampleEnrollmentsCount = Array.isArray(sample.enrollments)
            ? sample.enrollments.length
            : 0
          console.info(
            `[Canvas API] Sample section: id=${sample.id}, name="${sample.name}", students=${sampleStudentsCount}, enrollments=${sampleEnrollmentsCount}`
          )
        }
      }

      // Parse Link header for pagination
      const linkHeader = response.headers.get('link')
      if (linkHeader) {
        const links = linkHeader.split(',')
        const nextLink = links.find((link) => link.includes('rel="next"'))
        if (nextLink) {
          const match = nextLink.match(/<([^>]+)>/)
          url = match ? match[1] : ''
        } else {
          url = ''
        }
      } else {
        url = ''
      }
    }
  } catch (error: any) {
    console.error('Error fetching Canvas sections:', error)
    throw createError({
      statusCode: error.statusCode || 500,
      statusMessage: 'Failed to fetch sections from Canvas',
      data: error.data
    })
  }

  return sections
}

/**
 * Fetches course enrollments directly from the Canvas API.
 * Uses pagination with inter-page pacing (Technique D).
 */
export async function fetchCanvasCourseEnrollments(
  domain: string,
  courseId: string,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasEnrollment[]> {
  const enrollments: CanvasEnrollment[] = []
  let url = `https://${domain}/api/v1/courses/${courseId}/enrollments?type[]=StudentEnrollment&include[]=user&per_page=100`

  try {
    let isFirstPage = true
    while (url) {
      if (!isFirstPage) {
        await new Promise((resolve) => setTimeout(resolve, CANVAS_INTER_PAGE_DELAY_MS))
      }
      isFirstPage = false

      console.info(`[Canvas API] GET ${url}`)
      const response = await canvasFetch<CanvasEnrollment[]>(url, accessToken, {
        identityId: options?.identityId
      })

      const records = response.data
      console.info(
        `[Canvas API] Status ${response.status}, received: ${Array.isArray(records) ? `${records.length} enrollments` : typeof records}`
      )

      if (records && Array.isArray(records)) {
        enrollments.push(...records)
      }

      const linkHeader = response.headers.get('link')
      if (linkHeader) {
        const links = linkHeader.split(',')
        const nextLink = links.find((link) => link.includes('rel="next"'))
        if (nextLink) {
          const match = nextLink.match(/<([^>]+)>/)
          url = match ? match[1] : ''
        } else {
          url = ''
        }
      } else {
        url = ''
      }
    }
  } catch (error: any) {
    console.warn(`[Canvas API] Could not fetch course enrollments: ${error?.message || error}`)
  }

  return enrollments
}

/**
 * Fetches enrollments for a specific section directly from the Canvas API.
 * Uses pagination with inter-page pacing (Technique D).
 */
export async function fetchCanvasSectionEnrollments(
  domain: string,
  sectionId: number | string,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasEnrollment[]> {
  const enrollments: CanvasEnrollment[] = []
  let url = `https://${domain}/api/v1/sections/${sectionId}/enrollments?type[]=StudentEnrollment&include[]=user&per_page=100`

  try {
    let isFirstPage = true
    while (url) {
      if (!isFirstPage) {
        await new Promise((resolve) => setTimeout(resolve, CANVAS_INTER_PAGE_DELAY_MS))
      }
      isFirstPage = false

      console.info(`[Canvas API] GET ${url}`)
      const response = await canvasFetch<CanvasEnrollment[]>(url, accessToken, {
        identityId: options?.identityId
      })

      const records = response.data
      if (records && Array.isArray(records)) {
        enrollments.push(...records)
      }

      const linkHeader = response.headers.get('link')
      if (linkHeader) {
        const links = linkHeader.split(',')
        const nextLink = links.find((link) => link.includes('rel="next"'))
        if (nextLink) {
          const match = nextLink.match(/<([^>]+)>/)
          url = match ? match[1] : ''
        } else {
          url = ''
        }
      } else {
        url = ''
      }
    }
  } catch (error: any) {
    console.warn(
      `[Canvas API] Could not fetch section ${sectionId} enrollments: ${error?.message || error}`
    )
  }

  return enrollments
}

export interface CreateCanvasAssignmentOverrideInput {
  student_ids?: number[]
  title?: string
  unlock_at?: string | null
  due_at?: string | null
  lock_at?: string | null
  course_section_id?: number | null
  group_id?: number | null
}

/**
 * Creates an assignment override directly via Canvas REST API.
 */
export async function createCanvasAssignmentOverride(
  domain: string,
  courseId: number | string,
  assignmentId: number | string,
  overrideData: CreateCanvasAssignmentOverrideInput,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasAssignmentOverride> {
  const url = `https://${domain}/api/v1/courses/${courseId}/assignments/${assignmentId}/overrides`
  console.info(`[Canvas API] POST ${url}`)
  const response = await canvasFetch<CanvasAssignmentOverride>(url, accessToken, {
    method: 'POST',
    body: {
      assignment_override: overrideData
    },
    identityId: options?.identityId
  })
  return response.data
}

/**
 * Updates an existing assignment override directly via Canvas REST API.
 */
export async function updateCanvasAssignmentOverride(
  domain: string,
  courseId: number | string,
  assignmentId: number | string,
  overrideId: number | string,
  overrideData: Partial<CreateCanvasAssignmentOverrideInput>,
  accessToken: string,
  options?: { identityId?: string }
): Promise<CanvasAssignmentOverride> {
  const url = `https://${domain}/api/v1/courses/${courseId}/assignments/${assignmentId}/overrides/${overrideId}`
  console.info(`[Canvas API] PUT ${url}`)
  const response = await canvasFetch<CanvasAssignmentOverride>(url, accessToken, {
    method: 'PUT',
    body: {
      assignment_override: overrideData
    },
    identityId: options?.identityId
  })
  return response.data
}

/**
 * Deletes an assignment override directly via Canvas REST API.
 */
export async function deleteCanvasAssignmentOverride(
  domain: string,
  courseId: number | string,
  assignmentId: number | string,
  overrideId: number | string,
  accessToken: string,
  options?: { identityId?: string }
): Promise<void> {
  const url = `https://${domain}/api/v1/courses/${courseId}/assignments/${assignmentId}/overrides/${overrideId}`
  console.info(`[Canvas API] DELETE ${url}`)
  await canvasFetch(url, accessToken, {
    method: 'DELETE',
    identityId: options?.identityId
  })
}

/**
 * Executes a Canvas API request with automatic exponential backoff retry on throttling (429 or 403 Rate Limit Exceeded).
 */
export async function withCanvasRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  initialDelayMs = 1000
): Promise<T> {
  let attempt = 0
  let delay = initialDelayMs

  while (attempt <= maxRetries) {
    try {
      return await fn()
    } catch (err: any) {
      attempt++
      const status = err?.statusCode || err?.response?.status || err?.status
      const message = err?.message || err?.data?.message || ''
      const isRateLimit =
        status === 429 ||
        (status === 403 &&
          (message.toLowerCase().includes('rate limit') ||
            JSON.stringify(err?.data || '')
              .toLowerCase()
              .includes('rate limit')))

      if (isRateLimit && attempt <= maxRetries) {
        console.warn(
          `[Canvas API] Throttled (${status}). Retrying attempt ${attempt}/${maxRetries} after ${delay}ms...`
        )
        await new Promise((resolve) => setTimeout(resolve, delay))
        delay *= 2
        continue
      }
      throw err
    }
  }
  throw new Error('Canvas API call failed after retries')
}
