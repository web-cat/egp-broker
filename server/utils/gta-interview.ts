import type { H3Event } from 'h3'
import { createError } from 'h3'
import prisma from '@@/server/utils/db'
import type { CourseRole } from '@prisma/client'
import { combineDateAndTime, DEFAULT_GTA_TIMEZONE } from '@@/shared/utils/timezone'

export interface CourseAuthContext {
  userId: string
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    globalRole: string
  }
  courseRole: CourseRole | null
  isInstructor: boolean
  isGta: boolean
}

/**
 * Validates that the caller is logged in and belongs to the specified course.
 * Global ADMINs are granted full access with isInstructor = true.
 */
export async function assertCourseMember(
  event: H3Event,
  courseId: string
): Promise<CourseAuthContext> {
  const session = await getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const user = session.user

  if (user.globalRole === 'ADMIN') {
    return {
      userId: user.id,
      user,
      courseRole: 'ADMIN' as CourseRole,
      isInstructor: true,
      isGta: true
    }
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId
      }
    }
  })

  if (!enrollment) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden: Not enrolled in this course' })
  }

  const isInstructor = enrollment.role === 'TEACHER' || enrollment.role === 'ADMIN'
  const isGta = enrollment.role === 'TA'

  return {
    userId: user.id,
    user,
    courseRole: enrollment.role,
    isInstructor,
    isGta
  }
}

/**
 * Validates that targetUserId is enrolled as course staff (TA, TEACHER, or ADMIN) in the specified course.
 */
export async function assertUserIsCourseGta(courseId: string, targetUserId: string): Promise<void> {
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: targetUserId,
        courseId
      }
    }
  })

  if (!enrollment || !['TA', 'TEACHER', 'ADMIN'].includes(enrollment.role)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Target user is not enrolled as course staff (TA or Instructor) in this course'
    })
  }
}

/**
 * Enforces permissions for creating/editing GTA shifts:
 * - Course Instructors (and global ADMINs) can manage shifts for any enrolled TA in the course.
 * - GTAs (CourseRole.TA) can manage shifts only for themselves.
 * - If targetGtaUserId is provided, ensures that target user is indeed an enrolled TA in this course.
 */
export async function assertCourseInstructorOrSelfGta(
  event: H3Event,
  courseId: string,
  targetGtaUserId?: string
): Promise<CourseAuthContext> {
  const auth = await assertCourseMember(event, courseId)

  if (auth.isInstructor) {
    if (targetGtaUserId) {
      await assertUserIsCourseGta(courseId, targetGtaUserId)
    }
    return auth
  }

  if (auth.isGta) {
    if (targetGtaUserId && targetGtaUserId !== auth.userId) {
      throw createError({
        statusCode: 403,
        statusMessage: 'Forbidden: Teaching Assistants can only manage their own shifts'
      })
    }
    return auth
  }

  throw createError({
    statusCode: 403,
    statusMessage: 'Forbidden: You do not have permission to manage GTA shifts for this course'
  })
}

/**
 * Resolves the effective interview location for a list of reservations using the 3-tier hierarchy:
 * 1. Matching GtaShift.location
 * 2. Staff member's Enrollment.interviewLocation
 * 3. Course.interviewLocation
 */
export async function resolveReservationLocations(
  courseId: string,
  reservations: Array<{
    id: string
    gtaId: string
    startTime: Date | string
    endTime: Date | string
  }>,
  fallbackCourseLocation?: string | null
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>()
  if (!reservations || reservations.length === 0) {
    return result
  }

  const gtaIds = Array.from(new Set(reservations.map((r) => r.gtaId).filter(Boolean)))
  const startTimes = reservations
    .map((r) => (r.startTime ? new Date(r.startTime).getTime() : NaN))
    .filter((t) => Number.isFinite(t))

  let minDate: Date | null = null
  let maxDate: Date | null = null
  if (startTimes.length > 0) {
    const minMs = Math.min(...startTimes) - 24 * 60 * 60 * 1000
    const maxMs = Math.max(...startTimes) + 24 * 60 * 60 * 1000
    minDate = new Date(new Date(minMs).toISOString().slice(0, 10) + 'T00:00:00.000Z')
    maxDate = new Date(new Date(maxMs).toISOString().slice(0, 10) + 'T23:59:59.999Z')
  }

  const [courseRecord, staffEnrollments, shifts] = await Promise.all([
    fallbackCourseLocation !== undefined
      ? Promise.resolve({ interviewLocation: fallbackCourseLocation })
      : typeof prisma.course?.findUnique === 'function'
        ? prisma.course.findUnique({
            where: { id: courseId },
            select: { interviewLocation: true }
          })
        : Promise.resolve(null),
    gtaIds.length > 0 && typeof prisma.enrollment?.findMany === 'function'
      ? prisma.enrollment.findMany({
          where: {
            courseId,
            userId: { in: gtaIds }
          },
          select: {
            userId: true,
            interviewLocation: true
          }
        })
      : Promise.resolve([]),
    gtaIds.length > 0 && minDate && maxDate && typeof prisma.gtaShift?.findMany === 'function'
      ? prisma.gtaShift.findMany({
          where: {
            courseId,
            userId: { in: gtaIds },
            date: { gte: minDate, lte: maxDate }
          },
          select: {
            userId: true,
            date: true,
            startTime: true,
            endTime: true,
            location: true
          }
        })
      : Promise.resolve([])
  ])

  const courseLoc = courseRecord?.interviewLocation || null
  const staffLocMap = new Map<string, string | null>()
  for (const e of staffEnrollments || []) {
    if (e.interviewLocation) {
      staffLocMap.set(e.userId, e.interviewLocation)
    }
  }

  const shiftsByUser = new Map<
    string,
    Array<{ startMs: number; endMs: number; location: string | null }>
  >()
  for (const s of shifts || []) {
    if (!s.location) continue
    const startMs = combineDateAndTime(s.date, s.startTime, DEFAULT_GTA_TIMEZONE).getTime()
    const endMs = combineDateAndTime(s.date, s.endTime, DEFAULT_GTA_TIMEZONE).getTime()
    const list = shiftsByUser.get(s.userId) || []
    list.push({ startMs, endMs, location: s.location })
    shiftsByUser.set(s.userId, list)
  }

  for (const r of reservations) {
    const rStartMs = new Date(r.startTime).getTime()
    const rEndMs = new Date(r.endTime).getTime()
    const userShifts = shiftsByUser.get(r.gtaId) || []
    const matchedShift = userShifts.find((s) => s.startMs <= rStartMs && s.endMs >= rEndMs)
    const effective = matchedShift?.location || staffLocMap.get(r.gtaId) || courseLoc || null
    result.set(r.id, effective)
  }

  return result
}
