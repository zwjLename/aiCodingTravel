import { format, differenceInDays, parseISO, isValid } from 'date-fns'
import { zhCN } from 'date-fns/locale'

export function formatDate(date: string | Date, formatStr = 'yyyy-MM-dd'): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  if (!isValid(d)) return ''
  return format(d, formatStr, { locale: zhCN })
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'yyyy-MM-dd HH:mm')
}

export function formatRelativeDate(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  if (!isValid(d)) return ''
  return format(d, 'MM月dd日', { locale: zhCN })
}

export function getDaysBetween(startDate: string, endDate: string): number {
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  if (!isValid(start) || !isValid(end)) return 0
  return differenceInDays(end, start) + 1
}

export function getDayOfWeek(date: string | Date, dayOffset?: number): string {
  const d = typeof date === 'string' ? parseISO(date) : new Date(date)
  if (!isValid(d)) return ''
  const targetDate = dayOffset !== undefined ? addDays(d, dayOffset) : d
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return days[targetDate.getDay()]
}

export function isDateInRange(date: string, startDate: string, endDate: string): boolean {
  const d = parseISO(date)
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  if (!isValid(d) || !isValid(start) || !isValid(end)) return false
  return d >= start && d <= end
}

export function addDays(date: string | Date, days: number): Date {
  const d = typeof date === 'string' ? parseISO(date) : date
  const result = new Date(d)
  result.setDate(result.getDate() + days)
  return result
}
