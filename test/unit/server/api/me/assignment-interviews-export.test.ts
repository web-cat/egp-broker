import { describe, it, expect, vi, beforeEach } from 'vitest'
import exportInterviewsGet from '@@/server/api/me/assignments/[id]/interviews/export.get'
import prisma from '@@/server/utils/db'

vi.mock('@@/server/utils/db', () => ({
  default: {
    assignment: {
      findUnique: vi.fn()
    },
    enrollment: {
      findFirst: vi.fn()
    },
    gtaInterviewReservation: {
      findMany: vi.fn()
    }
  }
}))

vi.stubGlobal('getUserSession', (event: any) =>
  Promise.resolve({ user: event.context?.user || null })
)

const mockSetResponseHeaders = vi.fn()

vi.mock('h3', async () => {
  const actual = await vi.importActual('h3')
  return {
    ...actual,
    defineEventHandler: (handler: any) => handler,
    getRouterParam: (event: any, name: string) => event.context?.params?.[name] || null,
    setResponseHeaders: (...args: any[]) => mockSetResponseHeaders(...args),
    createError: (opts: any) => Object.assign(new Error(opts.statusMessage || 'Error'), opts)
  }
})

describe('API: GET /api/me/assignments/:id/interviews/export', () => {
  const mockEvent = (user: any = { id: 'teacher-1', globalRole: 'USER' }, id: string = 'asg-1') =>
    ({
      context: {
        user,
        params: { id }
      },
      node: { req: { method: 'GET' } }
    }) as any

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects unauthenticated requests with 401', async () => {
    await expect(exportInterviewsGet(mockEvent(null))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('rejects missing assignment id with 400', async () => {
    await expect(
      exportInterviewsGet(mockEvent({ id: 'teacher-1', globalRole: 'USER' }, ''))
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('returns 404 when assignment does not exist', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue(null)
    await expect(exportInterviewsGet(mockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects students and non-staff with 403', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue({
      id: 'asg-1',
      title: 'Project 1',
      courseId: 'course-1',
      hasInterviews: true
    } as any)
    vi.mocked(prisma.enrollment.findFirst).mockResolvedValue(null)

    await expect(
      exportInterviewsGet(mockEvent({ id: 'student-1', globalRole: 'USER' }))
    ).rejects.toMatchObject({ statusCode: 403 })
  })

  it('exports CSV with reservation details, TA name, and comments for authorized teacher', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue({
      id: 'asg-1',
      title: 'Project 1: Trees',
      courseId: 'course-1',
      hasInterviews: true
    } as any)
    vi.mocked(prisma.enrollment.findFirst).mockResolvedValue({
      id: 'enr-1',
      role: 'TEACHER'
    } as any)
    vi.mocked(prisma.gtaInterviewReservation.findMany).mockResolvedValue([
      {
        id: 'res-1',
        status: 'COMPLETED',
        startTime: new Date('2026-10-15T14:00:00Z'),
        endTime: new Date('2026-10-15T14:15:00Z'),
        checkedInAt: new Date('2026-10-15T14:01:00Z'),
        checkedOutAt: new Date('2026-10-15T14:14:00Z'),
        notes: 'Good work, check "edge cases"',
        createdAt: new Date('2026-10-14T12:00:00Z'),
        student: {
          firstName: 'Alice',
          lastName: 'Student',
          email: 'alice@vt.edu',
          studentId: '905111222'
        },
        gta: {
          firstName: 'Sarah',
          lastName: 'TA',
          email: 'sarah@vt.edu'
        }
      }
    ] as any)

    const csv = await exportInterviewsGet(mockEvent())

    expect(mockSetResponseHeaders).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="project-1-trees-interviews.csv"'
      })
    )
    expect(csv).toContain('Reservation ID,Assignment,Student Name,Student Email,Student ID')
    expect(csv).toContain('Alice Student,alice@vt.edu,905111222,Sarah TA,sarah@vt.edu,COMPLETED')
    expect(csv).toContain('"Good work, check ""edge cases"""')
  })
})
