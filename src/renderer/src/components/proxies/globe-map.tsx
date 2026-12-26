import { geoGraticule, geoPath } from 'd3'
import { feature, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { FeatureCollection, Geometry } from 'geojson'
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import worldTopology from 'world-atlas/countries-110m.json'
import {
  clamp,
  dragView,
  facing,
  facingView,
  GLOBE_MAX_ZOOM,
  globeProjection,
  globeRadius,
  turnView,
  type GlobeView
} from '@renderer/utils/globe'
import MapMarker, { type MapRegion } from './map-marker'

interface Props {
  width: number
  height: number
  regions: MapRegion[]
  // 有节点的国家（ISO 数字码）
  highlighted: Set<string>
  onPressRegion: (key: string) => void
}

const TURN_MS = 600
const DRAG_THRESHOLD = 4

const topology = worldTopology as unknown as Topology<{ countries: GeometryCollection }>
const COUNTRIES = (feature(topology, topology.objects.countries) as FeatureCollection<Geometry>)
  .features
// 只取两国之间的边界，不含海岸线和 180° 经线上的切口
const BORDERS = mesh(topology, topology.objects.countries, (a, b) => a !== b)
const GRID = geoGraticule().step([30, 30])()

const GlobeMap: React.FC<Props> = (props) => {
  const { width, height, regions, highlighted, onPressRegion } = props
  const gradientId = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const frameRef = useRef(0)
  const current = regions.find((r) => r.current)
  const [view, setView] = useState<GlobeView>(() => facingView(current?.point, 1))
  // 事件处理里读最新的值，避免每帧重新绑定事件
  const latest = useRef({ view, width, height, current })
  latest.current = { ...latest.current, width, height, current }

  // 一帧最多重画一次
  const show = useCallback((next: GlobeView): void => {
    latest.current.view = next
    if (frameRef.current) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0
      setView(latest.current.view)
    })
  }, [])

  const turnRef = useRef(0)
  const stopTurn = useCallback((): void => {
    cancelAnimationFrame(turnRef.current)
  }, [])

  const turnTo = useCallback(
    (to: GlobeView): void => {
      stopTurn()
      const from = latest.current.view
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const start = performance.now()
      const step = (now: number): void => {
        const t = still ? 1 : clamp((now - start) / TURN_MS, 0, 1)
        latest.current.view = turnView(from, to, t)
        setView(latest.current.view)
        if (t < 1) turnRef.current = requestAnimationFrame(step)
      }
      turnRef.current = requestAnimationFrame(step)
    },
    [stopTurn]
  )

  useEffect(
    () => (): void => {
      stopTurn()
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    },
    [stopTurn]
  )

  // 出口换了区域、且新位置在背面或边缘时，转过去
  const currentKey = current?.key
  useEffect(() => {
    const { view, current } = latest.current
    if (current && facing(view, current.point) < 0.2) turnTo(facingView(current.point, view.k))
  }, [currentKey, turnTo])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    let drag: { id: number; x: number; y: number; from: GlobeView; moved: boolean } | undefined

    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      stopTurn()
      const { view } = latest.current
      show({ ...view, k: clamp(view.k * Math.pow(1.002, -e.deltaY), 1, GLOBE_MAX_ZOOM) })
    }
    const onPointerDown = (e: PointerEvent): void => {
      if (e.button !== 0) return
      stopTurn()
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        from: latest.current.view,
        moved: false
      }
    }
    const onPointerMove = (e: PointerEvent): void => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      drag.moved = true
      const { width, height } = latest.current
      show(dragView(drag.from, dx, dy, globeRadius(width, height, drag.from.k)))
    }
    const onPointerUp = (e: PointerEvent): void => {
      if (!drag || e.pointerId !== drag.id) return
      if (drag.moved) {
        // 拖动结束时的 click 不算点击标记
        const swallow = (click: Event): void => click.stopPropagation()
        svg.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => svg.removeEventListener('click', swallow, { capture: true }))
      }
      drag = undefined
    }
    const onDoubleClick = (): void => turnTo(facingView(latest.current.current?.point, 1))

    svg.addEventListener('wheel', onWheel, { passive: false })
    svg.addEventListener('pointerdown', onPointerDown)
    svg.addEventListener('dblclick', onDoubleClick)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    return (): void => {
      svg.removeEventListener('wheel', onWheel)
      svg.removeEventListener('pointerdown', onPointerDown)
      svg.removeEventListener('dblclick', onDoubleClick)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [show, stopTurn, turnTo])

  const shapes = useMemo(() => {
    const collect = (active: boolean): FeatureCollection<Geometry> => ({
      type: 'FeatureCollection',
      features: COUNTRIES.filter((f) => highlighted.has(String(f.id)) === active)
    })
    return { land: collect(false), active: collect(true) }
  }, [highlighted])

  const projection = globeProjection(view, width, height)
  const path = geoPath(projection).digits(1)
  const sphere = { cx: width / 2, cy: height / 2, r: globeRadius(width, height, view.k) }

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      className="node-globe cursor-grab active:cursor-grabbing touch-none"
    >
      <defs>
        <radialGradient id={`${gradientId}-ocean`} cx="0.36" cy="0.3" r="0.75">
          <stop offset="0" stopColor="var(--globe-lit)" />
          <stop offset="1" stopColor="var(--globe-dim)" />
        </radialGradient>
        <radialGradient id={`${gradientId}-shade`} cx="0.4" cy="0.36" r="0.66">
          <stop offset="0.55" stopColor="var(--globe-shade)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--globe-shade)" />
        </radialGradient>
      </defs>
      <circle {...sphere} fill={`url(#${gradientId}-ocean)`} />
      <path d={path(GRID) ?? undefined} fill="none" stroke="var(--globe-grid)" strokeWidth={0.6} />
      <path d={path(shapes.land) ?? undefined} fill="var(--globe-land)" />
      <path d={path(shapes.active) ?? undefined} fill="var(--globe-active)" />
      <path
        d={path(BORDERS) ?? undefined}
        fill="none"
        stroke="var(--globe-border)"
        strokeWidth={0.6}
      />
      <circle {...sphere} fill={`url(#${gradientId}-shade)`} />
      {regions.map((region) => {
        // 背面和紧贴边缘的标记不显示
        const projected = facing(view, region.point) > 0.03 ? projection(region.point) : null
        if (!projected) return null
        const [x, y] = projected
        return <MapMarker key={region.key} region={region} x={x} y={y} onPress={onPressRegion} />
      })}
    </svg>
  )
}

export default GlobeMap
