import { describe, it, expect, vi, beforeEach } from 'vitest'
import exportPassesGet from '@@/server/api/me/assignments/[id]/passes/export.get'
import prisma from '@@/server/utils/db'

vi.mock('@@/server/utils/db', () => ({
  default: {
    assignment: {
      findUnique: vi.fn()
    },
    enrollment: {
      findFirst: vi.fn()
    },
    passRedemption: {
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

describe('API: GET /api/me/assignments/:id/passes/export', () => {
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
    await expect(exportPassesGet(mockEvent(null))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('rejects missing assignment id with 400', async () => {
    await expect(
      exportPassesGet(mockEvent({ id: 'teacher-1', globalRole: 'USER' }, ''))
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('returns 404 when assignment does not exist', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue(null)
    await expect(exportPassesGet(mockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects students and non-staff with 403', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue({
      id: 'asg-1',
      title: 'Project 1',
      courseId: 'course-1'
    } as any)
    vi.mocked(prisma.enrollment.findFirst).mockResolvedValue(null)

    await expect(
      exportPassesGet(mockEvent({ id: 'student-1', globalRole: 'USER' }))
    ).rejects.toMatchObject({ statusCode: 403 })
  })

  it('exports CSV with pass redemption details, times, and student info for authorized teacher', async () => {
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue({
      id: 'asg-1',
      title: 'Project 1: Trees',
      courseId: 'course-1'
    } as any)
    vi.mocked(prisma.enrollment.findFirst).mockResolvedValue({
      id: 'enr-1',
      role: 'TEACHER'
    } as any)
    vi.mocked(prisma.passRedemption.findMany).mockResolvedValue([
      {
        id: 'red-1',
        cost: 2,
        availableFrom: new Date('2026-10-16T04:00:00Z'),
        dueDate: new Date('2026-10-18T03:59:00Z'),
        acceptUntil: new Date('2026-10-20T03:59:00Z'),
        promptResponsesJson: { reason: 'Illness' },
        canvasOverrideId: 'ovr-99',
        createdAt: new Date('2026-10-15T14:00:00Z'),
        pool: {
          passType: {
            name: 'Mastery Pass',
            extensionOnly: false
          },
          user: {
            firstName: 'Alice',
            lastName: 'Student',
            email: 'alice@vt.edu',
            studentId: '905111222'
          }
        }
      }
    ] as any)

    const csv = await exportPassesGet(mockEvent())

    expect(mockSetResponseHeaders).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="project-1-trees-passes.csv"'
      })
    )
    expect(csv).toContain(
      'Redemption ID,Assignment,Student Name,Student Email,Student ID,Pass Type,Extension Only,Passes Spent,Redeemed At,Open Time,Due Time,Close Time,Prompt Responses,Canvas Override ID'
    )
    expect(csv).toContain(
      'red-1,Project 1: Trees,Alice Student,alice@vt.edu,905111222,Mastery Pass,No,2'
    )
    expect(csv).toContain('ovr-99')
  })
})
