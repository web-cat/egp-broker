/**
 * CBTF (Computer-Based Testing Facility) Schemas
 *
 * Validation schemas for CBTF operations, queries, and proctoring
 */

import { z } from 'zod'
import { normalizeTimeTo24h } from '../utils/timezone'

export const cbtfTimeRegex = /^([01]\d|2[0-3]):[0-5]\d$/

export const cbtfReservationStatusEnum = z.enum([
  'SCHEDULED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'COMPLETED',
  'MISSED',
  'CANCELLED'
])

export const cbtfFacilityConfigSchema = z.object({
  name: z.string().min(1, 'Facility name is required').max(100),
  totalSeats: z.number().int().min(1, 'At least 1 seat is required').max(500),
  seatAllocationOrder: z
    .array(z.number().int().positive())
    .min(1, 'Seat allocation order must not be empty'),
  checkInLeadMinutes: z.number().int().min(0).max(60).default(5),
  checkInGraceMinutes: z.number().int().min(0).max(60).default(15),
  timezone: z.string().min(1).default('America/New_York')
})

export const cbtfOperatingHoursInputSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    openTime: z.string().regex(cbtfTimeRegex, 'Invalid open time format (HH:mm)'),
    closeTime: z.string().regex(cbtfTimeRegex, 'Invalid close time format (HH:mm)')
  })
  .refine((data) => data.closeTime > data.openTime, {
    message: 'closeTime must be after openTime',
    path: ['closeTime']
  })

export const cbtfScheduleExceptionInputSchema = z.object({
  date: z.string().datetime(),
  isClosed: z.boolean().default(false),
  openTime: z
    .string()
    .regex(cbtfTimeRegex, 'Invalid open time format (HH:mm)')
    .nullable()
    .optional(),
  closeTime: z
    .string()
    .regex(cbtfTimeRegex, 'Invalid close time format (HH:mm)')
    .nullable()
    .optional(),
  reason: z.string().max(200).nullable().optional()
})

export const cbtfProctorShiftInputSchema = z
  .object({
    userId: z.string().cuid(),
    date: z.string().datetime(),
    startTime: z.string().regex(cbtfTimeRegex, 'Invalid start time format (HH:mm)'),
    endTime: z.string().regex(cbtfTimeRegex, 'Invalid end time format (HH:mm)')
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'endTime must be after startTime',
    path: ['endTime']
  })

export const createReservationInputSchema = z.object({
  assignmentId: z.string().cuid(),
  startTime: z.string().datetime()
})

export const rescheduleReservationInputSchema = z.object({
  startTime: z.string().datetime()
})

export const proctorCheckInInputSchema = z.object({
  studentId: z.string().trim().min(1, 'Student ID is required')
})

export const proctorCheckOutInputSchema = z.object({
  studentId: z.string().trim().min(1, 'Student ID is required')
})

export const cbtfAvailabilityQuerySchema = z.object({
  assignmentId: z.string().cuid(),
  timeOfDayPreference: z.enum(['morning', 'afternoon']).optional(),
  selectedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD')
    .optional(),
  blockId: z.string().optional()
})

export const cbtfReservationRowSchema = z.object({
  id: z.string(),
  facilityId: z.string(),
  assignmentId: z.string(),
  assignmentTitle: z.string().optional(),
  userId: z.string(),
  studentName: z.string().optional(),
  studentId: z.string().nullable().optional(),
  studentAvatarUrl: z.string().nullable().optional(),
  seatNumber: z.number().int(),
  startTime: z.string(),
  endTime: z.string(),
  status: cbtfReservationStatusEnum,
  checkedInAt: z.string().nullable(),
  checkedOutAt: z.string().nullable(),
  checkedInByUserId: z.string().nullable(),
  checkedOutByUserId: z.string().nullable()
})

export type CbtfFacilityConfigInput = z.infer<typeof cbtfFacilityConfigSchema>
export type CbtfOperatingHoursInput = z.infer<typeof cbtfOperatingHoursInputSchema>
export type CbtfScheduleExceptionInput = z.infer<typeof cbtfScheduleExceptionInputSchema>
export type CbtfProctorShiftInput = z.infer<typeof cbtfProctorShiftInputSchema>
export type CreateReservationInput = z.infer<typeof createReservationInputSchema>
export type RescheduleReservationInput = z.infer<typeof rescheduleReservationInputSchema>
export type ProctorCheckInInput = z.infer<typeof proctorCheckInInputSchema>
export type ProctorCheckOutInput = z.infer<typeof proctorCheckOutInputSchema>
export type CbtfAvailabilityQuery = z.infer<typeof cbtfAvailabilityQuerySchema>
export type CbtfReservationRow = z.infer<typeof cbtfReservationRowSchema>

export const updateFacilityInputSchema = cbtfFacilityConfigSchema.partial()

export const upsertOperatingHoursInputSchema = z
  .object({
    facilityId: z.string().min(1),
    dayOfWeek: z.number().int().min(0).max(6),
    openTime: z.string().regex(cbtfTimeRegex, 'Invalid open time format (HH:mm)'),
    closeTime: z.string().regex(cbtfTimeRegex, 'Invalid close time format (HH:mm)')
  })
  .refine((data) => data.closeTime > data.openTime, {
    message: 'closeTime must be after openTime',
    path: ['closeTime']
  })

const scheduleExceptionTimeField = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined || (typeof val === 'string' && !val.trim())) {
      return null
    }
    const normalized = normalizeTimeTo24h(val)
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid time format. Examples: 09:00, 9:00, 2:00 PM, 14:00'
      })
      return z.NEVER
    }
    return normalized
  })
  .optional()

export const createScheduleExceptionInputSchema = z
  .object({
    facilityId: z.string().min(1),
    date: z.string(),
    isClosed: z.boolean().optional(),
    openTime: scheduleExceptionTimeField,
    closeTime: scheduleExceptionTimeField,
    reason: z.string().max(200).nullable().optional()
  })
  .refine(
    (data) => {
      if (!data.isClosed && data.openTime && data.closeTime) {
        return data.closeTime > data.openTime
      }
      return true
    },
    {
      message: 'closeTime must be after openTime',
      path: ['closeTime']
    }
  )

export type CreateScheduleExceptionInput = z.infer<typeof createScheduleExceptionInputSchema>

export const updateScheduleExceptionInputSchema = z
  .object({
    date: z.string().optional(),
    isClosed: z.boolean().optional(),
    openTime: scheduleExceptionTimeField,
    closeTime: scheduleExceptionTimeField,
    reason: z.string().max(200).nullable().optional()
  })
  .refine(
    (data) => {
      if (!data.isClosed && data.openTime && data.closeTime) {
        return data.closeTime > data.openTime
      }
      return true
    },
    {
      message: 'closeTime must be after openTime',
      path: ['closeTime']
    }
  )

export type UpdateScheduleExceptionInput = z.infer<typeof updateScheduleExceptionInputSchema>

export const createProctorShiftInputSchema = z.object({
  facilityId: z.string().min(1),
  userId: z.string().min(1),
  startTime: z.string().datetime(),
  endTime: z.string().datetime()
})

export const createReservationNoteInputSchema = z
  .object({
    reservationId: z.string().min(1).optional(),
    seatNumber: z.number().int().min(1).optional(),
    content: z
      .string()
      .trim()
      .min(1, 'Note content cannot be empty')
      .max(5000, 'Note content cannot exceed 5000 characters'),
    hasPhotos: z.boolean().default(false)
  })
  .refine((data) => Boolean(data.reservationId || data.seatNumber), {
    message: 'Either reservationId or seatNumber must be provided',
    path: ['reservationId']
  })

export type CreateReservationNoteInput = z.infer<typeof createReservationNoteInputSchema>

export const searchUserByEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address')
})

export type SearchUserByEmailInput = z.infer<typeof searchUserByEmailSchema>

export const grantProctorRoleInputSchema = z.object({
  userId: z.string().min(1, 'User ID is required')
})

export type GrantProctorRoleInput = z.infer<typeof grantProctorRoleInputSchema>

export const cbtfBatchShiftSlotSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(cbtfTimeRegex, 'Invalid startTime format (HH:mm)'),
    endTime: z.string().regex(cbtfTimeRegex, 'Invalid endTime format (HH:mm)')
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'endTime must be after startTime',
    path: ['endTime']
  })

export const cbtfBatchGenerateShiftsSchema = z
  .object({
    facilityId: z.string().min(1, 'Facility ID is required'),
    userId: z.string().min(1, 'Proctor user ID is required'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be formatted as YYYY-MM-DD'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be formatted as YYYY-MM-DD'),
    shifts: z.array(cbtfBatchShiftSlotSchema).min(1, 'At least one shift slot is required'),
    shiftDefinition: z
      .string()
      .max(2000, 'Shift definition cannot exceed 2,000 characters')
      .optional()
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate']
  })

export type CbtfBatchGenerateShiftsInput = z.infer<typeof cbtfBatchGenerateShiftsSchema>

export const updateProctorShiftDefinitionSchema = z.object({
  shiftDefinition: z.string().max(2000, 'Shift definition cannot exceed 2,000 characters')
})

export type UpdateProctorShiftDefinitionInput = z.infer<typeof updateProctorShiftDefinitionSchema>

export const cbtfUpdateProctorShiftInputSchema = z
  .object({
    userId: z.string().min(1, 'Proctor user ID is required').optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime()
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'Shift end time must be after start time',
    path: ['endTime']
  })

export type CbtfUpdateProctorShiftInput = z.infer<typeof cbtfUpdateProctorShiftInputSchema>

export const resyncCbtfOverridesResponseSchema = z.object({
  totalChecked: z.number().int(),
  matched: z.number().int(),
  updated: z.number().int(),
  created: z.number().int(),
  changedOrCreated: z.number().int(),
  seatsReassigned: z.number().int().default(0),
  conflicts: z.number().int().default(0),
  errors: z.number().int(),
  details: z.array(
    z.object({
      reservationId: z.string(),
      studentName: z.string(),
      status: z.enum(['matched', 'updated', 'created', 'conflict', 'duplicate', 'error']),
      message: z.string().optional()
    })
  )
})

export type ResyncCbtfOverridesResponse = z.infer<typeof resyncCbtfOverridesResponseSchema>

export const repairCbtfTimezonesResponseSchema = z.object({
  totalChecked: z.number().int(),
  totalRepaired: z.number().int(),
  seatsReassigned: z.number().int().default(0),
  alreadyCorrect: z.number().int().default(0),
  conflicts: z.number().int().default(0),
  errors: z.number().int(),
  details: z.array(
    z.object({
      reservationId: z.string(),
      studentName: z.string(),
      previousStartUtc: z.string(),
      repairedStartUtc: z.string(),
      repairedStartEdt: z.string(),
      seatNumber: z.number().int(),
      status: z.enum(['repaired', 'already_correct', 'reassigned', 'conflict', 'error']),
      message: z.string().optional()
    })
  )
})

export type RepairCbtfTimezonesResponse = z.infer<typeof repairCbtfTimezonesResponseSchema>

export const repairCbtfRedemptionsResponseSchema = z.object({
  totalChecked: z.number().int(),
  totalRepaired: z.number().int(),
  alreadyCorrect: z.number().int().default(0),
  errors: z.number().int().default(0),
  details: z.array(
    z.object({
      redemptionId: z.string(),
      studentName: z.string(),
      studentEmail: z.string().optional(),
      oldDueDate: z.string().nullable().optional(),
      newDueDate: z.string().nullable().optional(),
      oldAcceptUntil: z.string().nullable().optional(),
      newAcceptUntil: z.string().nullable().optional(),
      status: z.enum(['repaired', 'already_correct', 'error']),
      message: z.string().optional()
    })
  )
})

export type RepairCbtfRedemptionsResponse = z.infer<typeof repairCbtfRedemptionsResponseSchema>

export const cbtfReservationQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z
    .enum(['ALL', 'SCHEDULED', 'CHECKED_IN', 'CHECKED_OUT', 'MISSED', 'CANCELLED'])
    .optional(),
  canvasSync: z.enum(['ALL', 'SYNCED', 'UNSYNCED']).optional(),
  from: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  to: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  upcomingOnly: z
    .union([z.enum(['true', 'false']), z.boolean()])
    .optional()
    .transform((val) => (val === undefined ? true : val === true || val === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50)
})

export type CbtfReservationQuery = z.infer<typeof cbtfReservationQuerySchema>

export const cbtfAdminBulkResyncInputSchema = z.object({
  search: z.string().trim().optional(),
  from: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  to: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  upcomingOnly: z.boolean().optional().default(true)
})

export type CbtfAdminBulkResyncInput = z.infer<typeof cbtfAdminBulkResyncInputSchema>

export interface CbtfAdminBulkResyncResult {
  totalChecked: number
  created: number
  updated: number
  skipped: number
  errors: number
}

export const cbtfAdminUpdateReservationSchema = z
  .object({
    status: z.enum(['SCHEDULED', 'CHECKED_IN', 'CHECKED_OUT', 'MISSED', 'CANCELLED']).optional(),
    seatNumber: z.number().int().min(1).optional(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().optional()
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return new Date(data.endTime) > new Date(data.startTime)
      }
      return true
    },
    {
      message: 'End time must be after start time',
      path: ['endTime']
    }
  )

export type CbtfAdminUpdateReservationInput = z.infer<typeof cbtfAdminUpdateReservationSchema>

export const cbtfAdminNotesQuerySchema = z.object({
  search: z.string().trim().optional(),
  student: z.string().trim().optional(),
  assignment: z.string().trim().optional(),
  course: z.string().trim().optional(),
  from: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  to: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20)
})

export type CbtfAdminNotesQuery = z.infer<typeof cbtfAdminNotesQuerySchema>

export const cbtfProctorReassignSeatSchema = z.object({
  reservationId: z.string().trim().min(1, 'Reservation ID is required'),
  targetSeatNumber: z.number().int().min(1, 'Target seat number must be at least 1')
})

export type CbtfProctorReassignSeatInput = z.infer<typeof cbtfProctorReassignSeatSchema>

export const proctorReservationActionSchema = z.object({
  reservationId: z.string().trim().min(1, 'Reservation ID is required')
})

export type ProctorReservationActionInput = z.infer<typeof proctorReservationActionSchema>

export const proctorStatusInputSchema = z.object({
  isOnDuty: z.boolean().default(false)
})

export type ProctorStatusInput = z.infer<typeof proctorStatusInputSchema>

export const proctorLookupQuerySchema = z.object({
  studentId: z.string().trim().min(1, 'Student ID query parameter is required')
})

export type ProctorLookupQuery = z.infer<typeof proctorLookupQuerySchema>
