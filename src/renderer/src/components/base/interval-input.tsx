import { cn, Input } from '@heroui/react'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { isValidInterval } from '@renderer/utils/interval'

interface Props {
  value?: number | string
  onChange: (value: number | string) => void
  className?: string
}

// 更新间隔：分钟数或 5 段 cron
const IntervalInput: React.FC<Props> = ({ value, onChange, className }) => {
  const { t } = useTranslation()
  const isCron = typeof value === 'string' && !/^\d+$/.test(value)
  const invalid = isCron && !isValidInterval(value)

  const hint = (): string => {
    if (invalid || value === undefined) return t('profiles.editInfo.intervalHint')
    return isCron ? t('profiles.editInfo.intervalCron') : t('profiles.editInfo.intervalMinutes')
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        size="sm"
        type="text"
        className={cn(className, invalid && 'border-red-500')}
        value={value?.toString() ?? ''}
        onValueChange={(v) => {
          // 输入限制
          if (!/^[\d\s*\-,/]*$/.test(v)) return
          onChange(/^\d+$/.test(v) ? parseInt(v, 10) || 0 : v)
        }}
        placeholder={t('profiles.editInfo.intervalPlaceholder')}
      />
      {/* 动态提示信息 */}
      <div className="text-xs" style={{ color: invalid ? '#ef4444' : '#6b7280' }}>
        {hint()}
      </div>
    </div>
  )
}

export default IntervalInput
