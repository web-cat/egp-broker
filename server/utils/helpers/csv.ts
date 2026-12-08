/**
 * Escapes a single cell value according to RFC 4180 CSV rules.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }

  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Serializes headers and row arrays into a UTF-8 CSV document.
 */
export function buildCsvDocument(headers: string[], rows: unknown[][], includeBom = true): string {
  const lines = [headers.map(escapeCsvCell).join(',')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','))
  }
  const content = lines.join('\r\n')
  return includeBom ? `\uFEFF${content}` : content
}

/**
 * Sanitizes an assignment title or label into a safe lowercase filename slug.
 */
export function sanitizeCsvFilename(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'export'
}
