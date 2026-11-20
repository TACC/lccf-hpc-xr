import * as ecs from '@8thwall/ecs'

const CLOSE_EVENT = 'scan-lock-close'
const CARD_DISTANCE_MULTIPLIER = 2
const SIZE_STEP = 1.25
const MIN_SIZE = 0.5
const MAX_SIZE = 3
const SIZE_SPEED = 10
const OUT_OF_VIEW_ANGLE_DEGREES = 30
const TOO_FAR_MULTIPLIER = 1.75
const TOO_CLOSE_MULTIPLIER = 0.4
const RECENTER_DELAY_MS = 500
const RECENTER_SPEED = 4
const RECENTER_DONE_FRACTION = 0.02
const FACE_SPEED = 6
const PARKED_Y = -1000000
const PARKED_SCALE = 0.000001
const STOP_ALL_AUDIO_EVENT = 'stop-all-audio'

interface ImageTargetEventData {
  name: string
}

interface Vec3 { x: number, y: number, z: number }
interface Quat { x: number, y: number, z: number, w: number }

interface CardState {
  pos: Vec3
  rot: Quat
  baseScale: Vec3
  distance: number
  sign: number
  recentering: boolean
  outOfViewSince: number | null
  lastTick: number
}

let activeTarget: string | null = null
let justClosed: string | null = null
let card: CardState | null = null
let targetSize = 1
let currentSize = 1
const pendingOpen = new Set<string>()
const cleanups = new Map<unknown, () => void>()

const OUT_OF_VIEW_COS = Math.cos((OUT_OF_VIEW_ANGLE_DEGREES * Math.PI) / 180)

const add = (a: Vec3, b: Vec3): Vec3 => ({x: a.x + b.x, y: a.y + b.y, z: a.z + b.z})
const sub = (a: Vec3, b: Vec3): Vec3 => ({x: a.x - b.x, y: a.y - b.y, z: a.z - b.z})
const scale = (v: Vec3, s: number): Vec3 => ({x: v.x * s, y: v.y * s, z: v.z * s})
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z
const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z)
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t))

const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const normalize = (v: Vec3): Vec3 => scale(v, 1 / (length(v) || 1))

const quatFromBasis = (bx: Vec3, by: Vec3, bz: Vec3): Quat => {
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

const nlerp = (a: Quat, b: Quat, t: number): Quat => {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1
  const q = {
    x: a.x + (s * b.x - a.x) * t,
    y: a.y + (s * b.y - a.y) * t,
    z: a.z + (s * b.z - a.z) * t,
    w: a.w + (s * b.w - a.w) * t,
  }
  const n = Math.hypot(q.x, q.y, q.z, q.w)
  return {x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n}
}

const rotate = (q: Quat, v: Vec3): Vec3 => {
  const tx = 2 * (q.y * v.z - q.z * v.y)
  const ty = 2 * (q.z * v.x - q.x * v.z)
  const tz = 2 * (q.x * v.y - q.y * v.x)
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  }
}

const cameraForward = (camQ: Quat, sign: number): Vec3 => rotate(camQ, {x: 0, y: 0, z: sign})

const facingCamera = (cardPos: Vec3, cam: Vec3, camQ: Quat, fallback: Quat): Quat => {
  const bz = sub(cam, cardPos)
  if (length(bz) < 1e-6) return fallback
  const z = normalize(bz)
  const up = rotate(camQ, {x: 0, y: 1, z: 0})
  const bx = cross(up, z)
  if (length(bx) < 1e-6) return fallback
  const x = normalize(bx)
  return quatFromBasis(x, cross(z, x), z)
}

const STYLE_ID = 'scan-lock-button-styles'

const injectStyles = (): void => {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
    .scan-lock-btn {
      background: rgba(77, 255, 255, 0.1);
      border: 1.5px solid #4DFFFF;
      color: #4DFFFF;
      font-family: 'Orbitron', 'Share Tech Mono', monospace;
      font-size: 0.85rem;
      padding: 10px 22px;
      cursor: pointer;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      transition: all 0.25s ease;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      border-radius: 4px;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      -webkit-user-select: none;
      user-select: none;
    }

    .scan-lock-btn:active {
      background: rgba(77, 255, 255, 0.22);
      box-shadow: 0 0 18px rgba(77, 255, 255, 0.45);
    }

    #scan-lock-close {
      position: fixed;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%);
      z-index: 99999;
    }

    #scan-lock-size {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 99999;
      gap: 8px;
      touch-action: manipulation;
    }

    #scan-lock-size .scan-lock-btn {
      padding: 10px 16px;
      letter-spacing: 0;
    }
  `
  document.head.appendChild(style)
}

const makeButton = (label: string, onTap: () => void): HTMLButtonElement => {
  const btn = document.createElement('button')
  btn.className = 'scan-lock-btn'
  btn.textContent = label
  let lastTouch = 0
  for (const type of ['touchstart', 'pointerdown', 'pointerup']) {
    btn.addEventListener(type, (e) => e.stopPropagation())
  }
  btn.addEventListener('touchend', (e) => {
    e.preventDefault()
    e.stopPropagation()
    lastTouch = performance.now()
    onTap()
  }, {passive: false})
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    if (performance.now() - lastTouch < 600) return
    onTap()
  })
  return btn
}

const changeSize = (factor: number): void => {
  targetSize = Math.min(MAX_SIZE, Math.max(MIN_SIZE, targetSize * factor))
}

interface Controls {
  close: HTMLButtonElement
  size: HTMLDivElement
}

let controls: Controls | null = null

const getControls = (): Controls => {
  if (controls) return controls
  injectStyles()

  const close = makeButton('Close', () => window.dispatchEvent(new Event(CLOSE_EVENT)))
  close.id = 'scan-lock-close'
  close.style.display = 'none'

  const size = document.createElement('div')
  size.id = 'scan-lock-size'
  size.style.display = 'none'
  size.append(
    makeButton('\u2212', () => changeSize(1 / SIZE_STEP)),
    makeButton('+', () => changeSize(SIZE_STEP)),
  )

  document.body.append(close, size)
  controls = {close, size}
  return controls
}

const setControlsVisible = (visible: boolean): void => {
  const {close, size} = getControls()
  close.style.display = visible ? 'block' : 'none'
  size.style.display = visible ? 'flex' : 'none'
}

ecs.registerComponent({
  name: 'scan-lock',
  schema: {
    targetName: ecs.string,
    imageTargetEntity: ecs.eid,
    cameraEntity: ecs.eid,
  },
  add: (world, component) => {
    type Listener = Parameters<typeof world.events.addListener>[2]

    const {eid} = component
    const {targetName} = component.schema

    const park = (): void => {
      ecs.Hidden.set(world, eid)
      world.setPosition(eid, 0, PARKED_Y, 0)
      world.setScale(eid, PARKED_SCALE, PARKED_SCALE, PARKED_SCALE)
    }

    park()
    getControls()

    const onSeen: Listener = (e) => {
      const {name} = e.data as ImageTargetEventData
      if (activeTarget || name !== targetName || name === justClosed) return
      activeTarget = name
      pendingOpen.add(name)
    }

    const onLost: Listener = (e) => {
      const {name} = e.data as ImageTargetEventData
      if (name === justClosed) justClosed = null
    }

    const onClose = (): void => {
      if (activeTarget !== targetName) return
      world.events.dispatch(world.events.globalId, STOP_ALL_AUDIO_EVENT, {})
      park()
      pendingOpen.delete(targetName)
      card = null
      justClosed = targetName
      activeTarget = null
      setControlsVisible(false)
    }

    const g = world.events.globalId
    world.events.addListener(g, ecs.events.REALITY_IMAGE_FOUND, onSeen)
    world.events.addListener(g, ecs.events.REALITY_IMAGE_UPDATED, onSeen)
    world.events.addListener(g, ecs.events.REALITY_IMAGE_LOST, onLost)
    window.addEventListener(CLOSE_EVENT, onClose)

    cleanups.set(eid, () => {
      world.events.removeListener(g, ecs.events.REALITY_IMAGE_FOUND, onSeen)
      world.events.removeListener(g, ecs.events.REALITY_IMAGE_UPDATED, onSeen)
      world.events.removeListener(g, ecs.events.REALITY_IMAGE_LOST, onLost)
      window.removeEventListener(CLOSE_EVENT, onClose)
    })
  },
  tick: (world, component) => {
    const {targetName, imageTargetEntity, cameraEntity} = component.schema
    if (activeTarget !== targetName) return
    const {eid} = component
    const now = performance.now()

    const {x: cx, y: cy, z: cz} = ecs.Position.get(world, cameraEntity)
    const {x: qx, y: qy, z: qz, w: qw} = ecs.Quaternion.get(world, cameraEntity)
    const cam: Vec3 = {x: cx, y: cy, z: cz}
    const camQ: Quat = {x: qx, y: qy, z: qz, w: qw}

    if (pendingOpen.has(targetName)) {
      pendingOpen.delete(targetName)
      const {x: tx, y: ty, z: tz} = ecs.Position.get(world, imageTargetEntity)
      const {x: sx, y: sy, z: sz} = ecs.Scale.get(world, imageTargetEntity)
      const toTarget = sub({x: tx, y: ty, z: tz}, cam)
      const sign = dot(rotate(camQ, {x: 0, y: 0, z: 1}), toTarget) >= 0 ? 1 : -1
      const distance = length(toTarget) * CARD_DISTANCE_MULTIPLIER
      const pos = add(cam, scale(cameraForward(camQ, sign), distance))
      card = {
        pos,
        rot: facingCamera(pos, cam, camQ, camQ),
        baseScale: {x: sx, y: sy, z: sz},
        distance,
        sign,
        recentering: false,
        outOfViewSince: null,
        lastTick: now,
      }
      currentSize = targetSize
      ecs.Hidden.remove(world, eid)
      setControlsVisible(true)
    }

    if (!card) return

    const dt = Math.min((now - card.lastTick) / 1000, 0.1)
    card.lastTick = now

    const forward = cameraForward(camQ, card.sign)
    const toCard = sub(card.pos, cam)
    const dist = length(toCard)
    const cosAngle = dist > 1e-6 ? dot(forward, toCard) / dist : 1
    const needsRecenter =
      cosAngle < OUT_OF_VIEW_COS ||
      dist > card.distance * TOO_FAR_MULTIPLIER ||
      dist < card.distance * TOO_CLOSE_MULTIPLIER

    if (!card.recentering) {
      if (needsRecenter) {
        card.outOfViewSince ??= now
        if (now - card.outOfViewSince >= RECENTER_DELAY_MS) card.recentering = true
      } else {
        card.outOfViewSince = null
      }
    }

    if (card.recentering) {
      const goalPos = add(cam, scale(forward, card.distance))
      const t = 1 - Math.exp(-RECENTER_SPEED * dt)
      card.pos = lerp(card.pos, goalPos, t)
      if (length(sub(card.pos, goalPos)) < card.distance * RECENTER_DONE_FRACTION) {
        card.recentering = false
        card.outOfViewSince = null
      }
    }

    card.rot = nlerp(card.rot, facingCamera(card.pos, cam, camQ, card.rot), 1 - Math.exp(-FACE_SPEED * dt))
    currentSize += (targetSize - currentSize) * (1 - Math.exp(-SIZE_SPEED * dt))
    const s = scale(card.baseScale, currentSize)
    world.setScale(eid, s.x, s.y, s.z)
    world.setPosition(eid, card.pos.x, card.pos.y, card.pos.z)
    world.setQuaternion(eid, card.rot.x, card.rot.y, card.rot.z, card.rot.w)
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})