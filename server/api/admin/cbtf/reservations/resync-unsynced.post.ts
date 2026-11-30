import { defineEventHandler, readValidatedBody, createError } from 'h3'
import prisma from '@@/server/utils/db'
import { syncCbtfReservationCanvasOverride } from '@@/server/utils/cbtf-canvas'
import {
  cbtfAdminBulkResyncInputSchema,
  type CbtfAdminBulkResyncResult
} from '@@/shared/schemas/cbtf.schema'
import type { ApiResponse } from '@@/shared/types/api'
import type { Prisma } from '@prisma/client'

export default defineEventHandler(
  async (event): Promise<ApiResponse<CbtfAdminBulkResyncResult>> => {
    const session = await getUserSession(event)
    if (!session?.user) {
      throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    }
    if (session.user.globalRole !== 'ADMIN') {
      throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
    }

    const body = await readValidatedBody(event, cbtfAdminBulkResyncInputSchema.parse)

    const where: Prisma.CbtfReservationWhereInput = {
      canvasOverrideId: null,
      status: { in: ['SCHEDULED', 'CHECKED_IN'] },
      assignment: {
        canvasAssignmentId: { not: null },
        course: {
          canvasCourseId: { not: null }
        }
      }
    }

    if (body.search) {
      const term = body.search.trim()
      where.user = {
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
          { studentId: { contains: term, mode: 'insensitive' } }
        ]
      }
    }

    if (body.from || body.to) {
      where.startTime = {
        ...(body.from ? { gte: new Date(body.from) } : {}),
        ...(body.to ? { lte: new Date(body.to) } : {})
      }
    } else if (body.upcomingOnly !== false) {
      where.startTime = { gte: new Date() }
    }

    const unsyncedReservations = await prisma.cbtfReservation.findMany({
      where,
      select: { id: true },
      orderBy: { startTime: 'asc' }
    })

    const summary: CbtfAdminBulkResyncResult = {
      totalChecked: unsyncedReservations.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: 0
    }

    for (const r of unsyncedReservations) {
      const result = await syncCbtfReservationCanvasOverride(r.id)
      if (result.status === 'created') summary.created++
      else if (result.status === 'updated') summary.updated++
      else if (result.status === 'skipped') summary.skipped++
      else summary.errors++
    }

    return {
      statusCode: 200,
      data: summary
    }
  }
)
