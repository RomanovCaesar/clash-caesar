import React from 'react'

// 地图上的一个区域：出口在这里的节点
export interface MapRegion {
  key: string
  label: string
  point: [number, number]
  count: number
  current: boolean
}

interface Props {
  region: MapRegion
  x: number
  y: number
  onPress: (key: string) => void
}

const MapMarker: React.FC<Props> = ({ region, x, y, onPress }) => {
  const { key, label, count, current } = region
  return (
    <g transform={`translate(${x},${y})`} className="cursor-pointer" onClick={() => onPress(key)}>
      <title>{`${label} · ${count}`}</title>
      {/* 倒三角标记，尖端落在坐标点上 */}
      <path
        d="M -6 -11 L 6 -11 L 0 0 Z"
        style={{
          fill: current ? 'hsl(var(--heroui-primary))' : 'hsl(var(--heroui-content1))',
          stroke: current
            ? 'hsl(var(--heroui-primary-foreground))'
            : 'hsl(var(--heroui-foreground) / 0.8)',
          strokeWidth: 1.4
        }}
      />
      {count > 1 && (
        <text
          x={8}
          y={-3}
          style={{
            fill: 'hsl(var(--heroui-foreground) / 0.85)',
            fontSize: 10,
            fontWeight: 600
          }}
        >
          {count}
        </text>
      )}
    </g>
  )
}

export default MapMarker
