/**
 * The name an export is saved under (Jacob, 12/1): "Project name - Report type - 2026-12-01.pdf".
 * The date as year-month-day so a folder of them sorts in order; characters Windows will not take
 * in a file name become dashes.
 */
export function exportName(project: string | null | undefined, type: string, date?: string | null, ext = 'pdf'): string {
  const parts = [project?.trim(), type.trim(), isoDay(date) ?? isoDay(new Date())].filter(Boolean) as string[]
  return `${parts.join(' - ').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ')}.${ext}`
}

/** A date as YYYY-MM-DD, from 2026-12-01, 12/01/2026, 12/1/26 or a Date; null when it cannot be read. */
export function isoDay(d: string | Date | null | undefined): string | null {
  if (!d) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  if (d instanceof Date) return isNaN(d.getTime()) ? null : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const s = d.trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s)
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(+m[1])}-${pad(+m[2])}`
  const t = new Date(s)
  return isNaN(t.getTime()) ? null : isoDay(t)
}
