import { describe, it, expect, vi, beforeEach } from 'vitest'
import resyncUnsyncedPost from '@@/server/api/admin/cbtf/reservations/resync-unsynced.post'
import prisma from '@@/server/utils/db'
import * as cbtfCanvas from '@@/server/utils/cbtf-canvas'

vi.mock('@@/server/utils/db', () => ({
  default: {
    cbtfReservation: {
      findMany: vi.fn()
    }
  }
}))

vi.mock('@@/server/utils/cbtf-canvas', () => ({
  syncCbtfReservationCanvasOverride: vi.fn()
}))

vi.stubGlobal('getUserSession', (event: any) =>
  Promise.resolve({ user: event.context?.user || null })
)

describe('API: POST /api/admin/cbtf/reservations/resync-unsynced', () => {
  const mockEvent = (user: any = { id: 'admin-1', globalRole: 'ADMIN' }, body: any = {}) =>
    ({
      context: { user },
      node: { req: { method: 'POST' } },
      _body: body
    }) as any

  vi.mock('h3', async () => {
    const actual = await vi.importActual('h3')
    return {
      ...actual,
      defineEventHandler: (handler: any) => handler,
      readValidatedBody: async (event: any, validator: any) => validator(event._body || {}),
      createError: (opts: any) => Object.assign(new Error(opts.statusMessage || 'Error'), opts)
    }
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects unauthenticated requests with 401', async () => {
    await expect(resyncUnsyncedPost(mockEvent(null))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('rejects non-admin users with 403', async () => {
    await expect(
      resyncUnsyncedPost(mockEvent({ id: 'user-1', globalRole: 'USER' }))
    ).rejects.toMatchObject({ statusCode: 403 })
  })

  it('retries all matching unsynced reservations and returns summary counts', async () => {
    vi.mocked(prisma.cbtfReservation.findMany).mockResolvedValue([
      { id: 'res-1' },
      { id: 'res-2' },
      { id: 'res-3' },
      { id: 'res-4' }
    ] as any)

    vi.mocked(cbtfCanvas.syncCbtfReservationCanvasOverride)
      .mockResolvedValueOnce({ status: 'created', overrideId: '101' })
      .mockResolvedValueOnce({ status: 'updated', overrideId: '102' })
      .mockResolvedValueOnce({ status: 'skipped', reason: 'external_tool' })
      .mockResolvedValueOnce({ status: 'error', error: '401 Unauthorized' })

    const res = await resyncUnsyncedPost(
      mockEvent({ id: 'admin-1', globalRole: 'ADMIN' }, { upcomingOnly: true })
    )

    expect(prisma.cbtfReservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          canvasOverrideId: null,
          status: { in: ['SCHEDULED', 'CHECKED_IN'] }
        })
      })
    )
    expect(res.statusCode).toBe(200)
    expect(res.data).toEqual({
      totalChecked: 4,
      created: 1,
      updated: 1,
      skipped: 1,
      errors: 1
    })
  })
})
