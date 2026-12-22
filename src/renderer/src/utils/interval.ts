import { isValidCron } from 'cron-validator'

// 大于 0 的分钟数，或合法的 5 段 cron
export function isValidInterval(interval: number | string | undefined): boolean {
  if (interval === undefined) return false
  if (/^\d+$/.test(interval.toString())) return Number(interval) > 0
  return isValidCron(interval.toString(), { seconds: false })
}
