import { geoNaturalEarth1, geoPath, select, zoom, zoomIdentity, type ZoomTransform } from 'd3'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import worldTopology from 'world-atlas/countries-110m.json'
import MapMarker, { type MapRegion } from './map-marker'

interface Props {
  width: number
  height: number
  regions: MapRegion[]
  // 有节点的国家（ISO 数字码）
  highlighted: Set<string>
  onPressRegion: (key: string) => void
}

const topology = worldTopology as unknown as Topology<{ countries: GeometryCollection }>
// 南极洲没有节点，去掉后地图能放得更大
const WORLD = (() => {
  const collection = feature(topology, topology.objects.countries) as FeatureCollection<Geometry>
  return {
    ...collection,
    features: collection.features.filter((f) => f.id !== '010')
  } as FeatureCollection<Geometry>
})()

const FlatMap: React.FC<Props> = (props) => {
  const { width, height, regions, highlighted, onPressRegion } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity)

  const { projection, path } = useMemo(() => {
    const projection = geoNaturalEarth1().fitSize([Math.max(width, 1), Math.max(height, 1)], WORLD)
    return { projection, path: geoPath(projection) }
  }, [width, height])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .translateExtent([
        [0, 0],
        [width, height]
      ])
      .on('zoom', (event) => setTransform(event.transform))
    const selection = select(svg)
    selection.call(behavior)
    return (): void => {
      selection.on('.zoom', null)
    }
  }, [width, height])

  return (
    <svg ref={svgRef} width={width} height={height} className="cursor-grab">
      <g transform={transform.toString()}>
        {WORLD.features.map((f: Feature<Geometry>) => (
          <path
            key={String(f.id)}
            d={path(f) ?? undefined}
            vectorEffect="non-scaling-stroke"
            style={{
              fill: highlighted.has(String(f.id))
                ? 'hsl(var(--heroui-primary) / 0.28)'
                : 'hsl(var(--heroui-default-200))',
              stroke: 'hsl(var(--heroui-content2))',
              strokeWidth: 0.6
            }}
          />
        ))}
      </g>
      {regions.map((region) => {
        const projected = projection(region.point)
        if (!projected) return null
        const [x, y] = transform.apply(projected)
        return <MapMarker key={region.key} region={region} x={x} y={y} onPress={onPressRegion} />
      })}
    </svg>
  )
}

export default FlatMap
