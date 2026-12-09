import { z } from 'zod'

export const DEFAULT_INTERVIEW_LEAD_TIME_MINUTES = 120 // 2 hours
export const MAX_INTERVIEW_LEAD_TIME_MINUTES = 30 * 24 * 60 // 30 days

const LEAD_TIME_REGEX =
  /^(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)?$/i

/**
 * Parses a flexible lead time input (e.g. "2h", "1.5h", "15m", "0", 90) into integer minutes.
 * Returns null when input is null, undefined, or an empty/whitespace string.
 * Throws an Error if the format is invalid or negative/out of range.
 */
export function parseLeadTimeToMinutes(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) {
    return null
  }

  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0 || input > MAX_INTERVIEW_LEAD_TIME_MINUTES) {
      throw new Error('Lead time must be between 0 and 30 days.')
    }
    return Math.round(input)
  }

  const trimmed = input.trim()
  if (trimmed === '') {
    return null
  }

  const match = LEAD_TIME_REGEX.exec(trimmed)
  if (!match) {
    throw new Error('Invalid lead time format. Use values like "2h", "1.5h", "15m", or "0".')
  }

  const value = Number(match[1])
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('Lead time must be a non-negative number.')
  }

  const unit = (match[2] || 'm').toLowerCase()
  let minutes: number
  if (unit.startsWith('h')) {
    minutes = Math.round(value * 60)
  } else if (unit.startsWith('d')) {
    minutes = Math.round(value * 24 * 60)
  } else {
    minutes = Math.round(value)
  }

  if (minutes > MAX_INTERVIEW_LEAD_TIME_MINUTES) {
    throw new Error('Lead time cannot exceed 30 days.')
  }

  return minutes
}

/**
 * Formats integer minutes into a concise human-readable string (e.g. 120 -> "2h", 90 -> "1.5h", 15 -> "15m", 0 -> "0").
 */
export function formatLeadTimeMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) {
    return ''
  }
  if (minutes === 0) {
    return '0'
  }
  if (minutes % (24 * 60) === 0) {
    return `${minutes / (24 * 60)}d`
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60}h`
  }
  if (minutes >= 60 && (minutes * 10) % 60 === 0) {
    return `${minutes / 60}h`
  }
  return `${minutes}m`
}

/**
 * Zod schema accepting flexible lead time strings/numbers (e.g. "2h", "15m", "0", 90) or null/undefined,
 * transforming to integer minutes | null | undefined.
 */
export const flexibleLeadTimeSchema = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined
    try {
      return parseLeadTimeToMinutes(val)
    } catch (err: any) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err?.message || 'Invalid lead time format'
      })
      return z.NEVER
    }
  })
