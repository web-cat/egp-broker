import { describe, it, expect } from 'vitest'
import { escapeCsvCell, buildCsvDocument, sanitizeCsvFilename } from '@@/server/utils/helpers/csv'

describe('CSV Helpers (server/utils/helpers/csv)', () => {
  describe('escapeCsvCell', () => {
    it('handles null and undefined as empty string', () => {
      expect(escapeCsvCell(null)).toBe('')
      expect(escapeCsvCell(undefined)).toBe('')
    })

    it('leaves plain strings and numbers unquoted', () => {
      expect(escapeCsvCell('Alice')).toBe('Alice')
      expect(escapeCsvCell(42)).toBe('42')
      expect(escapeCsvCell(true)).toBe('true')
    })

    it('wraps values containing commas, quotes, or newlines in double quotes and escapes quotes', () => {
      expect(escapeCsvCell('Hello, world')).toBe('"Hello, world"')
      expect(escapeCsvCell('Said "good job"')).toBe('"Said ""good job"""')
      expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"')
      expect(escapeCsvCell('Line 1\r\nLine 2')).toBe('"Line 1\r\nLine 2"')
    })
  })

  describe('buildCsvDocument', () => {
    it('builds UTF-8 BOM prefixed CRLF CSV string', () => {
      const csv = buildCsvDocument(
        ['Name', 'Comments'],
        [
          ['Alice', 'Great work, well done'],
          ['Bob', 'Needs "more" tests\nCheck edge cases']
        ]
      )
      expect(csv.startsWith('\uFEFF')).toBe(true)
      expect(csv).toBe(
        '\uFEFFName,Comments\r\nAlice,"Great work, well done"\r\nBob,"Needs ""more"" tests\nCheck edge cases"'
      )
    })
  })

  describe('sanitizeCsvFilename', () => {
    it('normalizes titles into safe lowercase slug', () => {
      expect(sanitizeCsvFilename('Project 1: AVL Trees / Lab')).toBe('project-1-avl-trees-lab')
      expect(sanitizeCsvFilename('   ')).toBe('export')
    })
  })
})
