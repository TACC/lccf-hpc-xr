export interface Vec3 { x: number, y: number, z: number }
export interface Quat { x: number, y: number, z: number, w: number }

export const UP: Vec3 = {x: 0, y: 1, z: 0}

export const add = (a: Vec3, b: Vec3): Vec3 => ({x: a.x + b.x, y: a.y + b.y, z: a.z + b.z})
export const sub = (a: Vec3, b: Vec3): Vec3 => ({x: a.x - b.x, y: a.y - b.y, z: a.z - b.z})
export const scale = (v: Vec3, s: number): Vec3 => ({x: v.x * s, y: v.y * s, z: v.z * s})
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z)
export const normalize = (v: Vec3): Vec3 => scale(v, 1 / (length(v) || 1))
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t))

export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

export const rotate = (q: Quat, v: Vec3): Vec3 => {
  const tx = 2 * (q.y * v.z - q.z * v.y)
  const ty = 2 * (q.z * v.x - q.x * v.z)
  const tz = 2 * (q.x * v.y - q.y * v.x)
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  }
}

export const nlerp = (a: Quat, b: Quat, t: number): Quat => {
  const sign = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1
  const q = {
    x: a.x + (sign * b.x - a.x) * t,
    y: a.y + (sign * b.y - a.y) * t,
    z: a.z + (sign * b.z - a.z) * t,
    w: a.w + (sign * b.w - a.w) * t,
  }
  const n = Math.hypot(q.x, q.y, q.z, q.w)
  return {x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n}
}

export const quatFromBasis = (bx: Vec3, by: Vec3, bz: Vec3): Quat => {
  const trace = bx.x + by.y + bz.z
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1)
    return {x: (by.z - bz.y) * s, y: (bz.x - bx.z) * s, z: (bx.y - by.x) * s, w: 0.25 / s}
  }
  if (bx.x > by.y && bx.x > bz.z) {
    const s = 2 * Math.sqrt(1 + bx.x - by.y - bz.z)
    return {x: 0.25 * s, y: (by.x + bx.y) / s, z: (bz.x + bx.z) / s, w: (by.z - bz.y) / s}
  }
  if (by.y > bz.z) {
    const s = 2 * Math.sqrt(1 + by.y - bx.x - bz.z)
    return {x: (by.x + bx.y) / s, y: 0.25 * s, z: (bz.y + by.z) / s, w: (bz.x - bx.z) / s}
  }
  const s = 2 * Math.sqrt(1 + bz.z - bx.x - by.y)
  return {x: (bz.x + bx.z) / s, y: (bz.y + by.z) / s, z: 0.25 * s, w: (bx.y - by.x) / s}
}

export const lookAtRotation = (from: Vec3, to: Vec3, up: Vec3): Quat | null => {
  const toTarget = sub(to, from)
  if (length(toTarget) < 1e-6) return null
  const z = normalize(toTarget)
  const side = cross(up, z)
  if (length(side) < 1e-6) return null
  const x = normalize(side)
  return quatFromBasis(x, cross(z, x), z)
}

export const easeFactor = (speed: number, dt: number): number => 1 - Math.exp(-speed * dt)
