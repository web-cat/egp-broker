import { defineEventHandler, createError, getRouterParam, setResponseHeaders } from 'h3'
import prisma from '@@/server/utils/db'
import { buildCsvDocument, sanitizeCsvFilename } from '@@/server/utils/helpers/csv'
import { formatDateInTz, getLocalDateString, getLocalTimeParts } from '@@/shared/utils/timezone'

const CSV_HEADERS = [
  'Reservation ID',
  'Assignment',
  'Student Name',
  'Student Email',
  'Student ID',
  'TA Name',
  'TA Email',
  'Status',
  'Date',
  'Start Time',
  'End Time',
  'Checked In At',
  'Checked Out At',
  'Comments',
  'Created At'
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
      courseId: true,
      hasInterviews: true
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

  const reservations = await prisma.gtaInterviewReservation.findMany({
    where: { assignmentId: assignment.id },
    select: {
      id: true,
      status: true,
      startTime: true,
      endTime: true,
      checkedInAt: true,
      checkedOutAt: true,
      notes: true,
      createdAt: true,
      student: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          studentId: true
        }
      },
      gta: {
        select: {
          firstName: true,
          lastName: true,
          email: true
        }
      }
    },
    orderBy: { startTime: 'asc' }
  })

  const assignmentTitle = assignment.title || 'Assignment'

  const rows = reservations.map((r) => {
    const studentName = `${r.student?.firstName || ''} ${r.student?.lastName || ''}`.trim()
    const gtaName = `${r.gta?.firstName || ''} ${r.gta?.lastName || ''}`.trim()

    return [
      r.id,
      assignmentTitle,
      studentName || r.student?.email || '',
      r.student?.email || '',
      r.student?.studentId || '',
      gtaName || r.gta?.email || '',
      r.gta?.email || '',
      r.status,
      getLocalDateString(new Date(r.startTime)),
      getLocalTimeParts(r.startTime).formattedTime,
      getLocalTimeParts(r.endTime).formattedTime,
      r.checkedInAt ? formatDateInTz(r.checkedInAt) : '',
      r.checkedOutAt ? formatDateInTz(r.checkedOutAt) : '',
      r.notes || '',
      formatDateInTz(r.createdAt)
    ]
  })

  const filename = `${sanitizeCsvFilename(assignmentTitle)}-interviews.csv`
  setResponseHeaders(event, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`
  })

  return buildCsvDocument(CSV_HEADERS, rows)
})
