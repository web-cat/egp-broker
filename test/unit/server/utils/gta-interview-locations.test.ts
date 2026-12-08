import { describe, it, expect, vi, beforeEach } from 'vitest'
import prisma from '@@/server/utils/db'
import { resolveReservationLocations } from '@@/server/utils/gta-interview'

vi.mock('@@/server/utils/db', () => ({
  default: {
    course: {
      findUnique: vi.fn()
    },
    enrollment: {
      findMany: vi.fn()
    },
    gtaShift: {
      findMany: vi.fn()
    }
  }
}))

describe('resolveReservationLocations (3-tier hierarchy)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('prioritizes shift location > staff enrollment location > course default location', async () => {
    vi.mocked(prisma.course.findUnique).mockResolvedValue({
      interviewLocation: 'McBryde 100 (Course Default)'
    } as any)

    vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
      { userId: 'ta-shift', interviewLocation: 'Torgersen 2000 (Staff Default)' },
      { userId: 'ta-staff', interviewLocation: 'Torgersen 2160 (Staff Default)' },
      { userId: 'ta-course', interviewLocation: null }
    ] as any)

    vi.mocked(prisma.gtaShift.findMany).mockResolvedValue([
      {
        userId: 'ta-shift',
        date: new Date('2026-10-15T00:00:00.000Z'),
        startTime: '10:00',
        endTime: '12:00',
        location: 'Zoom Room 42 (Shift Override)'
      }
    ] as any)

    const reservations = [
      {
        id: 'res-shift',
        gtaId: 'ta-shift',
        startTime: new Date('2026-10-15T14:30:00.000Z'), // 10:30 AM EDT
        endTime: new Date('2026-10-15T14:40:00.000Z')
      },
      {
        id: 'res-staff',
        gtaId: 'ta-staff',
        startTime: new Date('2026-10-15T15:00:00.000Z'),
        endTime: new Date('2026-10-15T15:10:00.000Z')
      },
      {
        id: 'res-course',
        gtaId: 'ta-course',
        startTime: new Date('2026-10-15T16:00:00.000Z'),
        endTime: new Date('2026-10-15T16:10:00.000Z')
      }
    ]

    const map = await resolveReservationLocations('course-1', reservations)

    expect(map.get('res-shift')).toBe('Zoom Room 42 (Shift Override)')
    expect(map.get('res-staff')).toBe('Torgersen 2160 (Staff Default)')
    expect(map.get('res-course')).toBe('McBryde 100 (Course Default)')
  })
})
