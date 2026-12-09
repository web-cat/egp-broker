import { defineEventHandler, getRouterParam, readValidatedBody, createError } from 'h3'
import prisma from '@@/server/utils/db'
import { assertCourseInstructorOrSelfGta } from '@@/server/utils/gta-interview'
import { createGtaShiftInputSchema } from '@@/shared/schemas/gta-interview.schema'
import type { ApiResponse } from '@@/shared/types/api'

export default defineEventHandler(async (event): Promise<ApiResponse<any>> => {
  const courseId = getRouterParam(event, 'courseId')
  if (!courseId) {
    throw createError({ statusCode: 400, statusMessage: 'Course ID is required' })
  }

  const { userId, date, startTime, endTime, location, interviewLeadTimeMinutes } =
    await readValidatedBody(event, (body) =>
      createGtaShiftInputSchema.parse({
        courseId,
        ...body
      })
    )

  await assertCourseInstructorOrSelfGta(event, courseId, userId)

  const shiftDate = new Date(`${date}T00:00:00.000Z`)
  const normalizedLocation =
    location === undefined || location === null || location === '' ? null : location

  const shift = await prisma.gtaShift.create({
    data: {
      courseId,
      userId,
      date: shiftDate,
      startTime,
      endTime,
      ...(normalizedLocation !== null ? { location: normalizedLocation } : {}),
      ...(interviewLeadTimeMinutes !== undefined && interviewLeadTimeMinutes !== null
        ? { interviewLeadTimeMinutes }
        : {})
    },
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
    }
  })

  return {
    statusCode: 201,
    data: shift
  }
})
