import { defineEventHandler, getRouterParam, readValidatedBody, createError } from 'h3'
import prisma from '@@/server/utils/db'
import { assertCourseInstructorOrSelfGta } from '@@/server/utils/gta-interview'
import { updateStaffInterviewLocationSchema } from '@@/shared/schemas/gta-interview.schema'
import type { ApiResponse } from '@@/shared/types/api'

export default defineEventHandler(
  async (event): Promise<ApiResponse<{ interviewLocation: string | null }>> => {
    const courseId = getRouterParam(event, 'courseId')
    const staffUserId = getRouterParam(event, 'id')

    if (!courseId || !staffUserId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Course ID and Staff User ID are required'
      })
    }

    await assertCourseInstructorOrSelfGta(event, courseId, staffUserId)

    const { interviewLocation } = await readValidatedBody(event, (body) =>
      updateStaffInterviewLocationSchema.parse(body)
    )

    const normalized =
      interviewLocation === undefined || interviewLocation === null || interviewLocation === ''
        ? null
        : interviewLocation

    const updated = await prisma.enrollment.update({
      where: {
        userId_courseId: {
          userId: staffUserId,
          courseId
        }
      },
      data: {
        interviewLocation: normalized
      },
      select: {
        interviewLocation: true
      }
    })

    return {
      statusCode: 200,
      data: {
        interviewLocation: updated.interviewLocation ?? null
      }
    }
  }
)
