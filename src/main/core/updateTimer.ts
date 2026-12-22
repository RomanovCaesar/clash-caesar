import { Cron } from 'croner'

// 定时触发的刷新至少间隔 1 分钟
const MIN_INTERVAL_MS = 60 * 1000
export const MAX_TIMER_DELAY_MS = 2_147_483_647

export function intervalDelayMs(interval: unknown): number | undefined {
  const requestedMs = Number(interval) * 60 * 1000
  if (!Number.isFinite(requestedMs) || requestedMs <= 0) return undefined
  return Math.min(Math.max(requestedMs, MIN_INTERVAL_MS), MAX_TIMER_DELAY_MS)
}

// 按更新间隔（分钟数或 5 段 cron）启动定时任务，返回停止函数；间隔无效时不启动
export function startUpdateTimer(
  interval: number | string | undefined,
  task: () => Promise<void>
): (() => void) | undefined {
  const delayMs = intervalDelayMs(interval)
  if (delayMs) {
    const timer = setInterval(task, delayMs)
    return () => clearInterval(timer)
  }

  if (typeof interval !== 'string') return undefined

  const cronExpression = interval.trim()
  // 只接受 5 段 cron；6 段 cron 带秒，会绕过 UI 造成秒级刷新。
  if (cronExpression.split(/\s+/).length !== 5) return undefined

  try {
    const cron = new Cron(cronExpression, task)
    return () => cron.stop()
  } catch {
    // ignore invalid cron
    return undefined
  }
}
