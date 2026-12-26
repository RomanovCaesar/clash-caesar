import { Button, Select, SelectItem, Spinner, Tooltip } from '@heroui/react'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IoEyeOffOutline, IoEyeOutline } from 'react-icons/io5'
import { MdRefresh } from 'react-icons/md'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import { refreshNodeGeo } from '@renderer/utils/ipc'
import {
  countryNumericId,
  countryOfRegion,
  isNodeMember,
  isNodeDown,
  regionKeyOfNode,
  regionLabel,
  regionPoint,
  UNKNOWN_REGION
} from '@renderer/utils/node-geo'
import { maskIp } from '../../../../shared/nodeGeo'
import FlatMap from './flat-map'
import GlobeMap from './globe-map'
import type { MapRegion } from './map-marker'

interface Props {
  groups: IMihomoMixedGroup[]
  geo: Record<string, INodeGeo>
  status?: INodeGeoStatus
  onSelect: (group: string, proxy: string) => Promise<void>
  // 一个区域有多个节点时，在左边列表展开该区域让用户选择
  onRevealRegion: (group: string, region: string) => void
}

// 选中的分组当前实际使用的节点（选中的是子分组时沿着子分组往下找）
function resolveNow(groups: IMihomoMixedGroup[], group: IMihomoMixedGroup): string {
  let now = group.now
  for (let depth = 0; depth < 8; depth++) {
    const next = groups.find((g) => g.name === now)
    if (!next || next.now === now) break
    now = next.now
  }
  return now
}

const NodeMap: React.FC<Props> = (props) => {
  const { groups, geo, status, onSelect, onRevealRegion } = props
  const { t, i18n } = useTranslation()
  const { appConfig, patchAppConfig } = useAppConfig()
  const { nodeMapGroup, nodeMap3d = false, hideExitIp = true } = appConfig || {}
  const [revealIp, setRevealIp] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  const selectGroups = useMemo(
    () => groups.filter((g) => g.type === 'Selector' && g.name !== 'GLOBAL'),
    [groups]
  )
  const target = selectGroups.find((g) => g.name === nodeMapGroup) ?? selectGroups[0]

  // 目标分组里的节点按区域归类
  const regions = useMemo(() => {
    const map = new Map<string, string[]>()
    target?.all.forEach((proxy) => {
      if (!isNodeMember(proxy)) return
      const key = regionKeyOfNode(geo, proxy)
      map.set(key, [...(map.get(key) ?? []), proxy.name])
    })
    return map
  }, [target, geo])

  const nowName = target ? resolveNow(groups, target) : ''
  const nowProxy = useMemo(
    () => groups.flatMap((g) => g.all).find((p) => p.name === nowName),
    [groups, nowName]
  )
  // 当前节点连不上时不显示缓存里的旧出口
  const nowDown = isNodeDown(nowProxy)
  const nowGeo = nowDown ? undefined : geo[nowName]
  const nowRegion = nowProxy ? regionKeyOfNode(geo, nowProxy) : UNKNOWN_REGION
  const highlighted = useMemo(() => {
    const ids = new Set<string>()
    regions.forEach((_names, key) => {
      const id = key === UNKNOWN_REGION ? undefined : countryNumericId(countryOfRegion(key))
      if (id) ids.add(id)
    })
    return ids
  }, [regions])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return (): void => observer.disconnect()
  }, [])

  const unknownLabel = t('proxies.map.unknownRegion')
  const mapRegions = useMemo(() => {
    const list: MapRegion[] = []
    regions.forEach((names, key) => {
      const point = regionPoint(key)
      if (!point) return
      const label = regionLabel(key, i18n.language, unknownLabel)
      list.push({ key, label, point, count: names.length, current: key === nowRegion })
    })
    // 当前区域最后画，叠在其它标记上面
    return list.sort((a, b) => Number(a.current) - Number(b.current))
  }, [regions, nowRegion, i18n.language, unknownLabel])

  const targetName = target?.name
  const onPressRegion = useCallback(
    (key: string): void => {
      const names = regions.get(key)
      if (!targetName || !names) return
      if (names.length === 1) void onSelect(targetName, names[0])
      else onRevealRegion(targetName, key)
    },
    [regions, targetName, onSelect, onRevealRegion]
  )

  const WorldMap = nodeMap3d ? GlobeMap : FlatMap
  const showIp = nowGeo?.ip ? (hideExitIp && !revealIp ? maskIp(nowGeo.ip) : nowGeo.ip) : ''

  return (
    <div className="h-full flex flex-col gap-2 p-2">
      <div className="flex items-center gap-2">
        <Select
          size="sm"
          className="flex-1"
          aria-label={t('proxies.map.group')}
          selectedKeys={target ? new Set([target.name]) : new Set()}
          disallowEmptySelection
          onSelectionChange={(v) => {
            void patchAppConfig({ nodeMapGroup: v.currentKey as string })
          }}
        >
          {selectGroups.map((g) => (
            <SelectItem key={g.name}>{g.name}</SelectItem>
          ))}
        </Select>
        <Tooltip content={t(nodeMap3d ? 'proxies.map.switchTo2d' : 'proxies.map.switchTo3d')}>
          <Button
            size="sm"
            isIconOnly
            variant={nodeMap3d ? 'flat' : 'light'}
            color={nodeMap3d ? 'primary' : 'default'}
            className="font-bold"
            aria-pressed={nodeMap3d}
            onPress={() => void patchAppConfig({ nodeMap3d: !nodeMap3d })}
          >
            3D
          </Button>
        </Tooltip>
        <Tooltip
          content={
            status?.running
              ? t('proxies.map.probing', { done: status.done, total: status.total })
              : t('proxies.map.refresh')
          }
        >
          <Button
            size="sm"
            isIconOnly
            variant="light"
            isDisabled={status?.running}
            onPress={() => void refreshNodeGeo(true)}
          >
            {status?.running ? <Spinner size="sm" /> : <MdRefresh className="text-lg" />}
          </Button>
        </Tooltip>
      </div>

      {target && (
        <div className="rounded-xl bg-content2 px-3 py-2 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            {nowRegion !== UNKNOWN_REGION && (
              <span className={`fi fi-${countryOfRegion(nowRegion).toLowerCase()} rounded-sm`} />
            )}
            <span className="shrink-0">{regionLabel(nowRegion, i18n.language, unknownLabel)}</span>
            <span className="text-foreground-400">»</span>
            <span className="truncate flag-emoji" title={nowName}>
              {nowName}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-foreground-500">
            <span>{t('proxies.map.exitIp')}</span>
            <span className="font-mono text-foreground">{showIp || '—'}</span>
            {showIp && hideExitIp && (
              <button
                className="text-foreground-400 hover:text-foreground"
                onClick={() => setRevealIp((v) => !v)}
              >
                {revealIp ? <IoEyeOutline size={14} /> : <IoEyeOffOutline size={14} />}
              </button>
            )}
            {nowGeo?.org && <span className="truncate">{nowGeo.org}</span>}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="relative flex-1 min-h-0 overflow-hidden rounded-xl bg-content2"
      >
        {size.width > 0 && size.height > 0 && (
          <WorldMap
            width={size.width}
            height={size.height}
            regions={mapRegions}
            highlighted={highlighted}
            onPressRegion={onPressRegion}
          />
        )}
        {status?.running && (
          <div className="absolute left-2 bottom-2 rounded-md bg-content1/80 px-2 py-1 text-xs text-foreground-500">
            {t('proxies.map.probing', { done: status.done, total: status.total })}
          </div>
        )}
        {regions.get(UNKNOWN_REGION)?.length && !status?.running ? (
          <div className="absolute right-2 bottom-2 rounded-md bg-content1/80 px-2 py-1 text-xs text-foreground-500">
            {t('proxies.map.unknownCount', { count: regions.get(UNKNOWN_REGION)?.length })}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default NodeMap
