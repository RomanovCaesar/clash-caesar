import { geoDistance, geoOrthographic, type GeoProjection } from 'd3'

export type LonLat = [number, number]

// 三维地球的视角：正对屏幕的经纬度和放大倍数
export interface GlobeView {
  lon: number
  lat: number
  k: number
}

export const GLOBE_MAX_ZOOM = 8
// 不知道当前出口时先对着东亚
const START_POINT: LonLat = [105, 30]
const MARGIN = 18

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function globeRadius(width: number, height: number, k: number): number {
  return Math.max(40, Math.min(width, height) / 2 - MARGIN) * k
}

export function globeProjection(view: GlobeView, width: number, height: number): GeoProjection {
  return geoOrthographic()
    .rotate([-view.lon, -view.lat])
    .scale(globeRadius(width, height, view.k))
    .translate([width / 2, height / 2])
    .clipAngle(90)
}

// 让某个位置转到正面的视角；纬度不转到底，避免只看到两极
export function facingView(point: LonLat | undefined, k: number): GlobeView {
  const [lon, lat] = point ?? START_POINT
  return { lon, lat: clamp(lat, -50, 50), k }
}

// 位置朝向屏幕的程度：1 为正中，0 为边缘，负数在背面
export function facing(view: GlobeView, point: LonLat): number {
  return Math.cos(geoDistance([view.lon, view.lat], point))
}

// 拖动 dx、dy 像素后的视角，正面中心跟着指针走
export function dragView(from: GlobeView, dx: number, dy: number, radius: number): GlobeView {
  const degrees = 180 / (Math.PI * radius)
  return {
    ...from,
    lon: from.lon - dx * degrees,
    lat: clamp(from.lat + dy * degrees, -85, 85)
  }
}

// 从 from 转到 to 的过程中 t（0~1）处的视角，经度走较近的一侧
export function turnView(from: GlobeView, to: GlobeView, t: number): GlobeView {
  const eased = 1 - Math.pow(1 - t, 3)
  let dLon = (to.lon - from.lon) % 360
  if (dLon > 180) dLon -= 360
  else if (dLon < -180) dLon += 360
  return {
    lon: from.lon + dLon * eased,
    lat: from.lat + (to.lat - from.lat) * eased,
    k: from.k + (to.k - from.k) * eased
  }
}
