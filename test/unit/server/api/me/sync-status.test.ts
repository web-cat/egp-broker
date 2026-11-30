import { describe, it, expect, vi, beforeEach } from 'vitest'
import syncStatusGet from '../../../../../server/api/me/sync-status.get'
import prisma from '@@/server/utils/db'

vi.mock('@@/server/utils/db', () => ({
  default: {
    user: {
      findUnique: vi.fn()
    },
    ltiIdentity: {
      findFirst: vi.fn()
    }
  }
}))

// Mock global getUserSession
vi.stubGlobal('getUserSession', (event: any) => Promise.resolve({ user: event.context.user }))

describe('API: /api/me/sync-status GET', () => {
  const mockEvent = (user: any = { id: 'u1', globalRole: 'USER' }) =>
    ({
      context: { user },
      node: { req: { method: 'GET' } }
    }) as any

  // Mocking h3 defineEventHandler
  vi.mock('h3', async () => {
    const actual = await vi.importActual('h3')
    return {
      ...actual,
      defineEventHandler: (handler: any) => handler,
      createError: (opts: any) => opts
    }
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return 401 when unauthenticated', async () => {
    const event = mockEvent(null)
    await expect(syncStatusGet(event)).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    })
  })

  it('should return canSync: false when user has no course context or platform', async () => {
    const event = mockEvent()
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      currentCourse: null
    } as any)

    const result = await syncStatusGet(event)
    expect(result).toEqual({
      statusCode: 200,
      data: { canSync: false, hasCourseContext: false, platformName: null }
    })
  })

  it('should return canSync: false when platform has no API key for user', async () => {
    const event = mockEvent()
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      currentCourse: {
        deployment: {
          platformId: 'plat1',
          platform: {
            id: 'plat1',
            name: 'Canvas LMS',
            issuer: 'https://canvas.instructure.com'
          }
        }
      }
    } as any)
    vi.mocked(prisma.ltiIdentity.findFirst).mockResolvedValue(null)

    const result = await syncStatusGet(event)
    expect(result).toEqual({
      statusCode: 200,
      data: {
        canSync: false,
        hasApiKey: false,
        isExpired: false,
        expiredAt: null,
        tokenError: null,
        tokenUpdatedAt: null,
        hasCourseContext: true,
        platformName: 'Canvas LMS'
      }
    })
  })

  it('should return canSync: true when user has an active identity with platformApiKey', async () => {
    const event = mockEvent()
    const updatedAt = new Date('2026-11-29T12:00:00Z')
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      currentCourse: {
        deployment: {
          platformId: 'plat1',
          platform: {
            id: 'plat1',
            name: 'Canvas LMS',
            issuer: 'https://canvas.instructure.com'
          }
        }
      }
    } as any)
    vi.mocked(prisma.ltiIdentity.findFirst).mockResolvedValue({
      id: 'ident1',
      platformApiKey: 'test-api-token',
      platformApiKeyExpiredAt: null,
      platformApiKeyError: null,
      updatedAt
    } as any)

    const result = await syncStatusGet(event)
    expect(result).toEqual({
      statusCode: 200,
      data: {
        canSync: true,
        hasApiKey: true,
        isExpired: false,
        expiredAt: null,
        tokenError: null,
        tokenUpdatedAt: updatedAt.toISOString(),
        hasCourseContext: true,
        platformName: 'Canvas LMS'
      }
    })
  })

  it('should return isExpired: true and canSync: false when platformApiKey is marked expired', async () => {
    const event = mockEvent()
    const expiredAt = new Date('2026-11-30T05:00:00Z')
    const updatedAt = new Date('2026-11-20T12:00:00Z')
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      currentCourse: {
        deployment: {
          platformId: 'plat1',
          platform: {
            id: 'plat1',
            name: 'Canvas LMS',
            issuer: 'https://canvas.instructure.com'
          }
        }
      }
    } as any)
    vi.mocked(prisma.ltiIdentity.findFirst).mockResolvedValue({
      id: 'ident1',
      platformApiKey: 'expired-token',
      platformApiKeyExpiredAt: expiredAt,
      platformApiKeyError: 'Expired access token.',
      updatedAt
    } as any)

    const result = await syncStatusGet(event)
    expect(result).toEqual({
      statusCode: 200,
      data: {
        canSync: false,
        hasApiKey: true,
        isExpired: true,
        expiredAt: expiredAt.toISOString(),
        tokenError: 'Expired access token.',
        tokenUpdatedAt: updatedAt.toISOString(),
        hasCourseContext: true,
        platformName: 'Canvas LMS'
      }
    })
  })
})
