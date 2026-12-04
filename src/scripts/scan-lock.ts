import * as ecs from '@8thwall/ecs'
import {CardControls, createCardControls} from './card-controls'
import {NarrationChangedData, WindowEvents, WorldEvents} from './events'
import {Eid, isDescendant} from './scene-utils'
import {
  Quat, UP, Vec3, add, dot, easeFactor, length, lerp, lookAtRotation, nlerp, rotate, scale, sub,
} from './vector-math'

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
const MAX_FRAME_SECONDS = 0.1
const SWITCH_DWELL_MS = 600

const OUT_OF_VIEW_COS = Math.cos((OUT_OF_VIEW_ANGLE_DEGREES * Math.PI) / 180)

interface ImageTargetEventData {
  name: string
}

interface Placement {
  pos: Vec3
  rot: Quat
  baseScale: Vec3
  distance: number
  forwardSign: number
  recentering: boolean
  outOfViewSince: number | null
  lastTick: number
}

interface ActiveCard {
  eid: Eid
  targetName: string
  placement: Placement | null
  close: () => void
  send: (event: string, data: object) => void
}

let active: ActiveCard | null = null
const closedUntilLost = new Set<string>()
const trackedSince = new Map<string, number>()
let targetSize = 1
let currentSize = 1
let controls: CardControls | null = null
const cleanups = new Map<Eid, () => void>()

const cameraForward = (camQ: Quat, sign: number): Vec3 => rotate(camQ, {x: 0, y: 0, z: sign})

const resize = (factor: number): void => {
  targetSize = Math.min(MAX_SIZE, Math.max(MIN_SIZE, targetSize * factor))
}

const stepNarration = (direction: number): void => {
  if (!active) return
  active.send(WorldEvents.NARRATION_STEP, {rootEid: active.eid, direction})
}

const getControls = (): CardControls => {
  if (!controls) {
    controls = createCardControls({
      onClose: () => active?.close(),
      onSmaller: () => resize(1 / SIZE_STEP),
      onBigger: () => resize(SIZE_STEP),
      onPrevious: () => stepNarration(-1),
      onNext: () => stepNarration(1),
    })
    window.addEventListener(WindowEvents.SHOW_CREDITS, () => active?.close())
  }
  return controls
}

const openPlacement = (cam: Vec3, camQ: Quat, targetPos: Vec3, targetScale: Vec3, now: number): Placement => {
  const toTarget = sub(targetPos, cam)
  const forwardSign = dot(rotate(camQ, {x: 0, y: 0, z: 1}), toTarget) >= 0 ? 1 : -1
  const distance = length(toTarget) * CARD_DISTANCE_MULTIPLIER
  const pos = add(cam, scale(cameraForward(camQ, forwardSign), distance))
  return {
    pos,
    rot: lookAtRotation(pos, cam, rotate(camQ, UP)) ?? camQ,
    baseScale: targetScale,
    distance,
    forwardSign,
    recentering: false,
    outOfViewSince: null,
    lastTick: now,
  }
}

const updatePlacement = (p: Placement, cam: Vec3, camQ: Quat, now: number): number => {
  const dt = Math.min((now - p.lastTick) / 1000, MAX_FRAME_SECONDS)
  p.lastTick = now

  const forward = cameraForward(camQ, p.forwardSign)
  const toCard = sub(p.pos, cam)
  const dist = length(toCard)
  const cosAngle = dist > 1e-6 ? dot(forward, toCard) / dist : 1
  const needsRecenter =
    cosAngle < OUT_OF_VIEW_COS ||
    dist > p.distance * TOO_FAR_MULTIPLIER ||
    dist < p.distance * TOO_CLOSE_MULTIPLIER

  if (!p.recentering) {
    if (needsRecenter) {
      p.outOfViewSince ??= now
      if (now - p.outOfViewSince >= RECENTER_DELAY_MS) p.recentering = true
    } else {
      p.outOfViewSince = null
    }
  }

  if (p.recentering) {
    const goal = add(cam, scale(forward, p.distance))
    p.pos = lerp(p.pos, goal, easeFactor(RECENTER_SPEED, dt))
    if (length(sub(p.pos, goal)) < p.distance * RECENTER_DONE_FRACTION) {
      p.recentering = false
      p.outOfViewSince = null
    }
  }

  const facing = lookAtRotation(p.pos, cam, rotate(camQ, UP))
  if (facing) p.rot = nlerp(p.rot, facing, easeFactor(FACE_SPEED, dt))

  return dt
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
    const globalId = world.events.globalId
    const send = (event: string, data: object): void => world.events.dispatch(globalId, event, data)

    const park = (): void => {
      ecs.Hidden.set(world, eid)
      world.setPosition(eid, 0, PARKED_Y, 0)
      world.setScale(eid, PARKED_SCALE, PARKED_SCALE, PARKED_SCALE)
    }

    const close = (): void => {
      if (active?.eid !== eid) return
      active = null
      closedUntilLost.add(targetName)
      send(WorldEvents.CARD_CLOSED, {rootEid: eid})
      park()
      getControls().setVisible(false)
    }

    const open = (): void => {
      active = {eid, targetName, placement: null, close, send}
    }

    const onSeen: Listener = (e) => {
      const {name} = e.data as ImageTargetEventData
      if (name !== targetName) return
      const now = performance.now()
      if (!trackedSince.has(name)) trackedSince.set(name, now)
      if (closedUntilLost.has(name)) return

      if (!active) {
        open()
        return
      }
      if (active.targetName === name) return
      if (now - (trackedSince.get(name) ?? now) < SWITCH_DWELL_MS) return

      active.close()
      open()
    }

    const onLost: Listener = (e) => {
      const {name} = e.data as ImageTargetEventData
      if (name !== targetName) return
      trackedSince.delete(name)
      closedUntilLost.delete(name)
    }

    const onNarrationChanged: Listener = (e) => {
      if (active?.eid !== eid) return
      const {sourceEid, index, total} = e.data as NarrationChangedData
      if (isDescendant(world, sourceEid as Eid, eid)) getControls().setProgress(index, total)
    }

    park()
    getControls()

    world.events.addListener(globalId, ecs.events.REALITY_IMAGE_FOUND, onSeen)
    world.events.addListener(globalId, ecs.events.REALITY_IMAGE_UPDATED, onSeen)
    world.events.addListener(globalId, ecs.events.REALITY_IMAGE_LOST, onLost)
    world.events.addListener(globalId, WorldEvents.NARRATION_CHANGED, onNarrationChanged)

    cleanups.set(eid, () => {
      world.events.removeListener(globalId, ecs.events.REALITY_IMAGE_FOUND, onSeen)
      world.events.removeListener(globalId, ecs.events.REALITY_IMAGE_UPDATED, onSeen)
      world.events.removeListener(globalId, ecs.events.REALITY_IMAGE_LOST, onLost)
      world.events.removeListener(globalId, WorldEvents.NARRATION_CHANGED, onNarrationChanged)
      if (active?.eid === eid) {
        active = null
        getControls().setVisible(false)
      }
    })
  },
  tick: (world, component) => {
    const {eid} = component
    if (!active || active.eid !== eid) return

    const {imageTargetEntity, cameraEntity} = component.schema
    const now = performance.now()
    const {x: cx, y: cy, z: cz} = ecs.Position.get(world, cameraEntity)
    const {x: qx, y: qy, z: qz, w: qw} = ecs.Quaternion.get(world, cameraEntity)
    const cam: Vec3 = {x: cx, y: cy, z: cz}
    const camQ: Quat = {x: qx, y: qy, z: qz, w: qw}

    if (!active.placement) {
      const {x: tx, y: ty, z: tz} = ecs.Position.get(world, imageTargetEntity)
      const {x: sx, y: sy, z: sz} = ecs.Scale.get(world, imageTargetEntity)
      active.placement = openPlacement(cam, camQ, {x: tx, y: ty, z: tz}, {x: sx, y: sy, z: sz}, now)
      currentSize = targetSize
      ecs.Hidden.remove(world, eid)
      getControls().setProgress(-1, 0)
      getControls().setVisible(true)
      active.send(WorldEvents.CARD_OPENED, {rootEid: eid})
    }

    const p = active.placement
    const dt = updatePlacement(p, cam, camQ, now)
    currentSize += (targetSize - currentSize) * easeFactor(SIZE_SPEED, dt)

    const s = scale(p.baseScale, currentSize)
    world.setScale(eid, s.x, s.y, s.z)
    world.setPosition(eid, p.pos.x, p.pos.y, p.pos.z)
    world.setQuaternion(eid, p.rot.x, p.rot.y, p.rot.z, p.rot.w)
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})
