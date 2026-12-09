import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import prisma from '@@/server/utils/db'
import { assertCourseMember } from '@@/server/utils/gta-interview'
import { INTERVIEW_SLOT_INTERVAL_MINUTES } from '@@/server/utils/gta-slots'
import { combineDateAndTime, DEFAULT_GTA_TIMEZONE } from '@@/shared/utils/timezone'
import type { ApiResponse } from '@@/shared/types/api'

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function minutesToTime(m: number): string {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export default defineEventHandler(async (event): Promise<ApiResponse<any[]>> => {
  const courseId = getRouterParam(event, 'courseId')
  if (!courseId) {
    throw createError({ statusCode: 400, statusMessage: 'Course ID is required' })
  }

  await assertCourseMember(event, courseId)

  const query = getQuery(event)
  const gtaId = query.gtaId as string | undefined
  const startDate = query.startDate as string | undefined
  const endDate = query.endDate as string | undefined

  const whereClause: any = {
    courseId
  }

  if (gtaId) {
    whereClause.userId = gtaId
  }

  if (startDate || endDate) {
    whereClause.date = {}
    if (startDate) {
      whereClause.date.gte = new Date(`${startDate}T00:00:00.000Z`)
    }
    if (endDate) {
      whereClause.date.lte = new Date(`${endDate}T23:59:59.999Z`)
    }
  }

  const shifts = await prisma.gtaShift.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          avatarUrl: true
        }
      }
    },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }]
  })

  const reservations =
    shifts.length > 0
      ? await prisma.gtaInterviewReservation.findMany({
          where: {
            assignment: { courseId },
            status: { notIn: ['CANCELLED', 'MISSED'] }
          },
          select: {
            gtaId: true,
            startTime: true
          }
        })
      : []

  const enrichedShifts = shifts.map((shift) => {
    const dateStr =
      typeof shift.date === 'string'
        ? shift.date.split('T')[0]
        : shift.date.toISOString().split('T')[0]

    const startMin = timeToMinutes(shift.startTime)
    const endMin = timeToMinutes(shift.endTime)

    let totalSlots = 0
    let bookedSlots = 0

    for (let cur = startMin; cur < endMin; cur += INTERVIEW_SLOT_INTERVAL_MINUTES) {
      totalSlots++
      const slotStartTime = minutesToTime(cur)
      const slotStartUtc = combineDateAndTime(dateStr, slotStartTime, DEFAULT_GTA_TIMEZONE)
      const isBooked = reservations.some(
        (r) =>
          r.gtaId === shift.userId &&
          Math.abs(r.startTime.getTime() - slotStartUtc.getTime()) < 60000
      )
      if (isBooked) {
        bookedSlots++
      }
    }

    return {
      ...shift,
      bookedSlots,
      totalSlots
    }
  })

  return {
    statusCode: 200,
    data: enrichedShifts
  }
})
