import { defineEventHandler, getRouterParam, readValidatedBody, createError } from 'h3'
import prisma from '@@/server/utils/db'
import { assertCourseInstructorOrSelfGta } from '@@/server/utils/gta-interview'
import { updateStaffInterviewLeadTimeSchema } from '@@/shared/schemas/gta-interview.schema'
import type { ApiResponse } from '@@/shared/types/api'

export default defineEventHandler(
  async (event): Promise<ApiResponse<{ interviewLeadTimeMinutes: number | null }>> => {
    const courseId = getRouterParam(event, 'courseId')
    const staffUserId = getRouterParam(event, 'id')

    if (!courseId || !staffUserId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Course ID and Staff User ID are required'
      })
    }

    await assertCourseInstructorOrSelfGta(event, courseId, staffUserId)

    const { interviewLeadTimeMinutes } = await readValidatedBody(event, (body) =>
      updateStaffInterviewLeadTimeSchema.parse(body)
    )

    const updated = await prisma.enrollment.update({
      where: {
        userId_courseId: {
          userId: staffUserId,
          courseId
        }
      },
      data: {
        interviewLeadTimeMinutes: interviewLeadTimeMinutes ?? null
      },
      select: {
        interviewLeadTimeMinutes: true
      }
    })

    return {
      statusCode: 200,
      data: {
        interviewLeadTimeMinutes: updated.interviewLeadTimeMinutes ?? null
      }
    }
  }
)
