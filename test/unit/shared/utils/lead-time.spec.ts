import { describe, it, expect } from 'vitest'
import {
  parseLeadTimeToMinutes,
  formatLeadTimeMinutes,
  flexibleLeadTimeSchema
} from '@@/shared/utils/lead-time'

describe('Shared Utility: lead-time', () => {
  describe('parseLeadTimeToMinutes', () => {
    it('parses flexible units (hours, minutes, days, bare numbers, zero)', () => {
      expect(parseLeadTimeToMinutes('2h')).toBe(120)
      expect(parseLeadTimeToMinutes('1.5h')).toBe(90)
      expect(parseLeadTimeToMinutes('15m')).toBe(15)
      expect(parseLeadTimeToMinutes('45 min')).toBe(45)
      expect(parseLeadTimeToMinutes('1d')).toBe(1440)
      expect(parseLeadTimeToMinutes('0')).toBe(0)
      expect(parseLeadTimeToMinutes(0)).toBe(0)
      expect(parseLeadTimeToMinutes('30')).toBe(30)
      expect(parseLeadTimeToMinutes(90)).toBe(90)
    })

    it('returns null for empty, null, or undefined', () => {
      expect(parseLeadTimeToMinutes(null)).toBeNull()
      expect(parseLeadTimeToMinutes(undefined)).toBeNull()
      expect(parseLeadTimeToMinutes('')).toBeNull()
      expect(parseLeadTimeToMinutes('   ')).toBeNull()
    })

    it('throws on invalid or negative values', () => {
      expect(() => parseLeadTimeToMinutes('-5m')).toThrow()
      expect(() => parseLeadTimeToMinutes('abc')).toThrow()
      expect(() => parseLeadTimeToMinutes('2w')).toThrow()
      expect(() => parseLeadTimeToMinutes(-10)).toThrow()
    })
  })

  describe('formatLeadTimeMinutes', () => {
    it('formats minutes into concise readable units', () => {
      expect(formatLeadTimeMinutes(null)).toBe('')
      expect(formatLeadTimeMinutes(undefined)).toBe('')
      expect(formatLeadTimeMinutes(0)).toBe('0')
      expect(formatLeadTimeMinutes(15)).toBe('15m')
      expect(formatLeadTimeMinutes(90)).toBe('1.5h')
      expect(formatLeadTimeMinutes(120)).toBe('2h')
      expect(formatLeadTimeMinutes(1440)).toBe('1d')
    })
  })

  describe('flexibleLeadTimeSchema', () => {
    it('validates and transforms valid inputs', () => {
      expect(flexibleLeadTimeSchema.parse('2h')).toBe(120)
      expect(flexibleLeadTimeSchema.parse('15m')).toBe(15)
      expect(flexibleLeadTimeSchema.parse('0')).toBe(0)
      expect(flexibleLeadTimeSchema.parse('')).toBeNull()
      expect(flexibleLeadTimeSchema.parse(null)).toBeNull()
      expect(flexibleLeadTimeSchema.parse(undefined)).toBeUndefined()
    })

    it('rejects invalid inputs', () => {
      expect(() => flexibleLeadTimeSchema.parse('invalid')).toThrow()
      expect(() => flexibleLeadTimeSchema.parse('-1h')).toThrow()
    })
  })
})
