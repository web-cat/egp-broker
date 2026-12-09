import { defineEventHandler, createError, getRouterParam, setResponseHeaders } from 'h3'
import prisma from '@@/server/utils/db'
import { buildCsvDocument, sanitizeCsvFilename } from '@@/server/utils/helpers/csv'
import { formatDateInTz } from '@@/shared/utils/timezone'

const CSV_HEADERS = [
  'Redemption ID',
  'Assignment',
  'Student Name',
  'Student Email',
  'Student ID',
  'Pass Type',
  'Extension Only',
  'Passes Spent',
  'Redeemed At',
  'Open Time',
  'Due Time',
  'Close Time',
  'Prompt Responses',
  'Canvas Override ID'
]

export default defineEventHandler(async (event): Promise<string> => {
  const session = await getUserSession(event)
  if (!session?.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    })
  }

  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Assignment ID is required'
    })
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      courseId: true
    }
  })

  if (!assignment) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Assignment not found'
    })
  }

  if (session.user.globalRole !== 'ADMIN') {
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        userId: session.user.id,
        courseId: assignment.courseId,
        role: { in: ['TEACHER', 'ADMIN', 'TA'] }
      },
      select: { id: true, role: true }
    })

    if (!enrollment) {
      throw createError({
        statusCode: 403,
        statusMessage: 'Forbidden: Course staff access required'
      })
    }
  }

  const redemptions = await prisma.passRedemption.findMany({
    where: { assignmentId: assignment.id },
    select: {
      id: true,
      cost: true,
      availableFrom: true,
      dueDate: true,
      acceptUntil: true,
      promptResponsesJson: true,
      canvasOverrideId: true,
      createdAt: true,
      pool: {
        select: {
          passType: {
            select: {
              name: true,
              extensionOnly: true
            }
          },
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              studentId: true
            }
          }
        }
      }
    },
    orderBy: { createdAt: 'asc' }
  })

  const assignmentTitle = assignment.title || 'Assignment'

  const rows = redemptions.map((r) => {
    const student = r.pool?.user
    const passType = r.pool?.passType
    const studentName = `${student?.firstName || ''} ${student?.lastName || ''}`.trim()
    const promptResponses =
      r.promptResponsesJson &&
      typeof r.promptResponsesJson === 'object' &&
      Object.keys(r.promptResponsesJson as Record<string, unknown>).length > 0
        ? JSON.stringify(r.promptResponsesJson)
        : ''

    return [
      r.id,
      assignmentTitle,
      studentName || student?.email || '',
      student?.email || '',
      student?.studentId || '',
      passType?.name || '',
      passType?.extensionOnly ? 'Yes' : 'No',
      r.cost,
      formatDateInTz(r.createdAt),
      r.availableFrom ? formatDateInTz(r.availableFrom) : '',
      r.dueDate ? formatDateInTz(r.dueDate) : '',
      r.acceptUntil ? formatDateInTz(r.acceptUntil) : '',
      promptResponses,
      r.canvasOverrideId || ''
    ]
  })

  const filename = `${sanitizeCsvFilename(assignmentTitle)}-passes.csv`
  setResponseHeaders(event, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`
  })

  return buildCsvDocument(CSV_HEADERS, rows)
})
