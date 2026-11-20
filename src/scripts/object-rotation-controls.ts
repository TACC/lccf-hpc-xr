import * as ecs from '@8thwall/ecs'
import {CardEventData, WorldEvents} from './events'
import {Eid, findChildWithLabel, isDescendant} from './scene-utils'

interface DragData {
  targetEid?: Eid
  x?: number
  y?: number
  deltaX?: number
  deltaY?: number
  vx?: number
  vy?: number
  speed?: number
}

interface Sample {
  x: number
  y: number
  t: number
}

interface Wiggle {
  startAt: number
  base: {x: number, y: number, z: number, w: number}
  amplitude: number
}

const MAX_SAMPLES = 10
const STOP_VELOCITY = 0.01
const MIN_SAMPLE_SECONDS = 0.001
const WIGGLE_DELAY_MS = 400
const WIGGLE_DURATION_MS = 1600
const WIGGLE_CYCLES = 2

const cleanups = new Map<Eid, () => void>()
const wiggles = new Map<Eid, Wiggle>()

const nowSeconds = (): number => performance.now() / 1000

ecs.registerComponent({
  name: 'object-rotation-controls',
  schema: {
    cameraEid: ecs.eid,
    modelLabel: ecs.string,
    radiansPerPixel: ecs.f32,
    flickThresholdPxPerSec: ecs.f32,
    flickImpulseGain: ecs.f32,
    dragGain: ecs.f32,
    minFlickAngularVel: ecs.f32,
    historyLookbackFrames: ecs.ui8,
    decayRate: ecs.f32,
    introWiggleDegrees: ecs.f32,
  },
  schemaDefaults: {
    modelLabel: 'model',
    radiansPerPixel: 1,
    flickThresholdPxPerSec: 900.0,
    flickImpulseGain: 0.08,
    dragGain: 5.0,
    minFlickAngularVel: 0.8,
    historyLookbackFrames: 3,
    decayRate: 1.5,
    introWiggleDegrees: 25,
  },
  data: {
    rotationVelocity: ecs.f32,
    axisX: ecs.f32,
    axisY: ecs.f32,
    axisZ: ecs.f32,
    dragging: ecs.ui8,
    startX: ecs.f32,
    startY: ecs.f32,
    lastX: ecs.f32,
    lastY: ecs.f32,
    startT: ecs.f32,
    lastT: ecs.f32,
    baseQx: ecs.f32,
    baseQy: ecs.f32,
    baseQz: ecs.f32,
    baseQw: ecs.f32,
  },
  add: (world, component) => {
    type Listener = Parameters<typeof world.events.addListener>[2]

    const {eid, dataAttribute} = component
    const {
      cameraEid, modelLabel, radiansPerPixel, flickThresholdPxPerSec, flickImpulseGain,
      dragGain, minFlickAngularVel, historyLookbackFrames, introWiggleDegrees,
    } = component.schema
    const lookback = Math.max(1, historyLookbackFrames)
    const history: Sample[] = []
    const globalId = world.events.globalId

    const initial = dataAttribute.cursor(eid)
    initial.rotationVelocity = 0
    initial.axisX = 0
    initial.axisY = 0
    initial.axisZ = 1
    initial.dragging = 0
    dataAttribute.commit(eid)

    const rotationTarget = (): Eid => findChildWithLabel(world, eid, modelLabel) ?? eid

    const stopWiggle = (): void => {
      const wiggle = wiggles.get(eid)
      if (!wiggle) return
      wiggles.delete(eid)
      const {x, y, z, w} = wiggle.base
      ecs.Quaternion.set(world, rotationTarget(), ecs.math.quat.xyzw(x, y, z, w))
    }

    const onCardOpened: Listener = (event) => {
      const {rootEid} = (event.data ?? {}) as Partial<CardEventData>
      if (!introWiggleDegrees || rootEid == null || !isDescendant(world, eid, rootEid as Eid)) return
      stopWiggle()
      const {x, y, z, w} = ecs.Quaternion.get(world, rotationTarget())
      wiggles.set(eid, {
        startAt: performance.now() + WIGGLE_DELAY_MS,
        base: {x, y, z, w},
        amplitude: (introWiggleDegrees * Math.PI) / 180,
      })
    }

    const onCardClosed: Listener = (event) => {
      const {rootEid} = (event.data ?? {}) as Partial<CardEventData>
      if (rootEid != null && isDescendant(world, eid, rootEid as Eid)) stopWiggle()
    }

    const screenToAxis = (dx: number, dy: number) => {
      const camQ = cameraEid && ecs.Quaternion.has(world, cameraEid)
        ? ecs.math.quat.from(ecs.Quaternion.get(world, cameraEid))
        : ecs.math.quat.xyzw(0, 0, 0, 1)
      const right = camQ.timesVec(ecs.math.vec3.xyz(1, 0, 0))
      const up = camQ.timesVec(ecs.math.vec3.xyz(0, 1, 0))
      const ax = up.x * dx + right.x * dy
      const ay = up.y * dx + right.y * dy
      const az = up.z * dx + right.z * dy
      const len = Math.hypot(ax, ay, az) || 1
      return {x: ax / len, y: ay / len, z: az / len}
    }

    const onDragStart: Listener = (event) => {
      const target = rotationTarget()
      const {targetEid, x = 0, y = 0} = (event.data ?? {}) as DragData
      if (targetEid != null && targetEid !== eid && targetEid !== target) return

      stopWiggle()
      const now = nowSeconds()
      const base = ecs.Quaternion.get(world, target)
      const state = dataAttribute.cursor(eid)
      state.dragging = 1
      state.rotationVelocity = 0
      state.startX = x
      state.startY = y
      state.lastX = x
      state.lastY = y
      state.startT = now
      state.lastT = now
      state.baseQx = base.x
      state.baseQy = base.y
      state.baseQz = base.z
      state.baseQw = base.w
      dataAttribute.commit(eid)

      history.length = 0
      history.push({x, y, t: now})
    }

    const onDrag: Listener = (event) => {
      const state = dataAttribute.cursor(eid)
      if (!state.dragging) return

      const data = (event.data ?? {}) as DragData
      const x = data.x ?? state.lastX + Number(data.deltaX || 0)
      const y = data.y ?? state.lastY + Number(data.deltaY || 0)
      const dx = x - state.startX
      const dy = y - state.startY
      const pixels = Math.hypot(dx, dy)

      if (pixels > 1e-6) {
        const axis = screenToAxis(dx, dy)
        const half = (pixels * radiansPerPixel * dragGain) / 2
        const s = Math.sin(half)
        const dq = ecs.math.quat.xyzw(axis.x * s, axis.y * s, axis.z * s, Math.cos(half))
        const baseQ = ecs.math.quat.xyzw(state.baseQx, state.baseQy, state.baseQz, state.baseQw)
        ecs.Quaternion.set(world, rotationTarget(), ecs.math.quat.from(dq).times(baseQ))
      }

      const now = nowSeconds()
      state.lastX = x
      state.lastY = y
      state.lastT = now
      dataAttribute.commit(eid)

      history.push({x, y, t: now})
      if (history.length > MAX_SAMPLES) history.shift()
    }

    const onDragEnd: Listener = (event) => {
      const state = dataAttribute.cursor(eid)
      if (!state.dragging) return
      state.dragging = 0

      const data = (event.data ?? {}) as DragData
      let vx = Number(data.vx || 0)
      let vy = Number(data.vy || 0)
      let speed = Number(data.speed || 0)

      if (speed <= 0 && history.length >= 2) {
        const from = history[Math.max(0, history.length - 1 - lookback)]
        const to = history[history.length - 1]
        const dt = Math.max(MIN_SAMPLE_SECONDS, to.t - from.t)
        vx = (to.x - from.x) / dt
        vy = (to.y - from.y) / dt
        speed = Math.hypot(vx, vy)
      }

      if (speed > flickThresholdPxPerSec) {
        const axis = screenToAxis(vx, vy)
        state.axisX = axis.x
        state.axisY = axis.y
        state.axisZ = axis.z
        state.rotationVelocity = Math.max(speed * flickImpulseGain, minFlickAngularVel)
      } else {
        state.rotationVelocity = 0
      }
      dataAttribute.commit(eid)
    }

    world.events.addListener(globalId, WorldEvents.DRAG_START, onDragStart)
    world.events.addListener(globalId, WorldEvents.DRAG, onDrag)
    world.events.addListener(globalId, WorldEvents.DRAG_END, onDragEnd)
    world.events.addListener(globalId, WorldEvents.CARD_OPENED, onCardOpened)
    world.events.addListener(globalId, WorldEvents.CARD_CLOSED, onCardClosed)

    cleanups.set(eid, () => {
      world.events.removeListener(globalId, WorldEvents.DRAG_START, onDragStart)
      world.events.removeListener(globalId, WorldEvents.DRAG, onDrag)
      world.events.removeListener(globalId, WorldEvents.DRAG_END, onDragEnd)
      world.events.removeListener(globalId, WorldEvents.CARD_OPENED, onCardOpened)
      world.events.removeListener(globalId, WorldEvents.CARD_CLOSED, onCardClosed)
      wiggles.delete(eid)
    })
  },
  tick: (world, component) => {
    const target = findChildWithLabel(world, component.eid, component.schema.modelLabel) ?? component.eid

    const wiggle = wiggles.get(component.eid)
    if (wiggle) {
      const progress = (performance.now() - wiggle.startAt) / WIGGLE_DURATION_MS
      if (progress < 0) return
      const {x, y, z, w} = wiggle.base
      const base = ecs.math.quat.xyzw(x, y, z, w)
      if (progress >= 1) {
        wiggles.delete(component.eid)
        ecs.Quaternion.set(world, target, base)
        return
      }
      const angle = wiggle.amplitude * Math.sin(2 * Math.PI * WIGGLE_CYCLES * progress) * (1 - progress)
      const turn = ecs.math.quat.xyzw(0, Math.sin(angle / 2), 0, Math.cos(angle / 2))
      ecs.Quaternion.set(world, target, ecs.math.quat.from(turn).times(base))
      return
    }

    const state = component.data
    if (state.dragging || state.rotationVelocity <= 0) return

    const dt = world.time.delta * 0.001
    const half = (state.rotationVelocity * dt) / 2
    const s = Math.sin(half)
    const dq = ecs.math.quat.xyzw(state.axisX * s, state.axisY * s, state.axisZ * s, Math.cos(half))
    ecs.Quaternion.set(world, target, ecs.math.quat.from(dq).times(ecs.Quaternion.get(world, target)))

    state.rotationVelocity *= Math.pow(0.1, dt * component.schema.decayRate)
    if (state.rotationVelocity < STOP_VELOCITY) state.rotationVelocity = 0
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})