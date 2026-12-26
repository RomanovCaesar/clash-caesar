import { describe, expect, it } from 'vitest'
import { dragView, facing, facingView, globeProjection, globeRadius, turnView } from './globe'

const view = { lon: 100, lat: 20, k: 1 }

describe('globe view', () => {
  it('puts the point it faces in the middle', () => {
    expect(globeProjection(view, 400, 300)([100, 20])).toEqual([200, 150])
    expect(facing(view, [100, 20])).toBeCloseTo(1)
    expect(facing(view, [-80, -20])).toBeCloseTo(-1)
  })

  it('does not tilt all the way to a pole', () => {
    expect(facingView([10, 78], 2)).toEqual({ lon: 10, lat: 50, k: 2 })
  })

  it('keeps the dragged point under the pointer', () => {
    const radius = globeRadius(400, 300, 1)
    const from = { lon: 0, lat: 0, k: 1 }
    const [x] = globeProjection(dragView(from, 10, 0, radius), 400, 300)([0, 0]) ?? [0]
    expect(x).toBeCloseTo(210, 0)
    expect(dragView(from, 0, 10_000, radius).lat).toBe(85)
  })

  it('turns the short way across the date line', () => {
    const from = { lon: 170, lat: 0, k: 1 }
    const to = { lon: -170, lat: 40, k: 3 }
    expect(turnView(from, to, 0)).toEqual(from)
    expect(turnView(from, to, 1)).toEqual({ lon: 190, lat: 40, k: 3 })
    // still the short way after the globe was dragged round several times
    expect(turnView({ ...from, lon: 170 + 720 }, to, 1).lon).toBe(910)
  })
})
