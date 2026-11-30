import { defineEventHandler, createError } from 'h3'
import prisma from '@@/server/utils/db'
import type { ApiResponse } from '@@/shared/types/api'
import type { SyncStatusResponse } from '@@/shared/schemas/sync.schema'

export default defineEventHandler(async (event): Promise<ApiResponse<SyncStatusResponse>> => {
  const session = await getUserSession(event)
  if (!session.user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  // Get current course and platform
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      currentCourse: {
        include: {
          deployment: {
            include: {
              platform: true
            }
          }
        }
      }
    }
  })

  // Basic checks
  if (!user?.currentCourse?.deployment?.platformId) {
    return {
      statusCode: 200,
      data: {
        canSync: false,
        hasCourseContext: false,
        platformName: null
      }
    }
  }

  const platformId = user.currentCourse.deployment.platformId
  const platformName =
    user.currentCourse.deployment.platform.name ||
    user.currentCourse.deployment.platform.issuer ||
    'Canvas'

  // Check for identity for this platform (including whether key is expired)
  const identity = await prisma.ltiIdentity.findFirst({
    where: {
      userId: session.user.id,
      platformId: platformId
    },
    select: {
      id: true,
      platformApiKey: true,
      platformApiKeyExpiredAt: true,
      platformApiKeyError: true,
      updatedAt: true
    }
  })

  const hasApiKey = Boolean(identity?.platformApiKey)
  const isExpired = Boolean(identity?.platformApiKey && identity?.platformApiKeyExpiredAt)

  return {
    statusCode: 200,
    data: {
      canSync: hasApiKey && !isExpired,
      hasApiKey,
      isExpired,
      expiredAt: identity?.platformApiKeyExpiredAt?.toISOString() ?? null,
      tokenError: identity?.platformApiKeyError ?? null,
      tokenUpdatedAt: hasApiKey && identity?.updatedAt ? identity.updatedAt.toISOString() : null,
      hasCourseContext: true,
      platformName
    }
  }
})
